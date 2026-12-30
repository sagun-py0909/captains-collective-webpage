/* Admin panel: rides, photos and site text. */
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtDate = d => { const [y, m, dd] = String(d).split("-").map(Number); return y ? `${dd} ${MONTHS[m - 1]} ${y}` : ""; };
  const TEXT_KEYS = ["motto", "tagline", "about", "stat_followers", "stat_riders", "instagram", "whatsapp"];

  let store, rides = [], photos = [], toastT;
  const toast = (msg, err) => { const t = $("toast"); t.textContent = msg; t.className = "toast" + (err ? " err" : ""); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, err ? 5000 : 2500); };
  const busy = (b, on, label) => { b.disabled = on; if (label) b.textContent = label; };

  /* ---------- tabs ---------- */
  const TABS = ["rides", "photos", "text"];
  const pick = name => TABS.forEach(n => { $("t-" + n).setAttribute("aria-selected", n === name); $("p-" + n).hidden = n !== name; });
  TABS.forEach(n => $("t-" + n).addEventListener("click", () => pick(n)));

  /* ---------- rides ---------- */
  const renderRides = () => {
    const list = rides.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    $("rideList").innerHTML = list.length ? list.map(r => `<div class="item">
      <div><h4>${esc(r.title)}${r.sample ? ' <span class="tag">Sample</span>' : ""}</h4>
      <p>${esc(fmtDate(r.date))}${r.time ? " · " + esc(r.time) : ""} · ${esc(r.route || "Route TBC")} · ${esc(r.level)}</p></div>
      <div class="acts"><button class="btn ghost small" data-edit="${esc(r.id)}">Edit</button><button class="btn danger small" data-del="${esc(r.id)}">Delete</button></div></div>`).join("")
      : `<div class="empty">No rides yet. Add the first one above.</div>`;
  };
  const resetRideForm = () => { $("rideForm").reset(); $("r-id").value = ""; $("rideFormTitle").textContent = "Add a ride"; $("rideSave").textContent = "Add ride"; $("rideCancel").hidden = true; };
  $("rideCancel").addEventListener("click", resetRideForm);
  $("rideList").addEventListener("click", async e => {
    const ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
    if (ed) {
      const r = rides.find(x => String(x.id) === ed.dataset.edit); if (!r) return;
      $("r-id").value = r.id; $("r-title").value = r.title || ""; $("r-date").value = r.date || ""; $("r-time").value = (r.time || "").slice(0, 5);
      $("r-level").value = r.level || "Easy"; $("r-km").value = r.km ?? ""; $("r-route").value = r.route || ""; $("r-meet").value = r.meet || "";
      $("rideFormTitle").textContent = "Edit ride"; $("rideSave").textContent = "Save changes"; $("rideCancel").hidden = false;
      $("rideForm").scrollIntoView({ behavior: "smooth" }); $("r-title").focus();
    }
    if (del) {
      if (del.dataset.confirm !== "1") { del.dataset.confirm = "1"; del.textContent = "Tap again to delete"; setTimeout(() => { del.dataset.confirm = ""; del.textContent = "Delete"; }, 3000); return; }
      try { await store.deleteRide(del.dataset.del); await loadRides(); toast("Ride deleted"); } catch (err) { toast(err.message, true); }
    }
  });
  $("rideForm").addEventListener("submit", async e => {
    e.preventDefault();
    const r = { id: $("r-id").value || undefined, title: $("r-title").value.trim(), date: $("r-date").value, time: $("r-time").value, level: $("r-level").value, km: $("r-km").value, route: $("r-route").value.trim(), meet: $("r-meet").value.trim() };
    const b = $("rideSave"), label = b.textContent; busy(b, true, "Saving…");
    try { await store.saveRide(r); await loadRides(); toast(r.id ? "Ride updated" : "Ride added"); resetRideForm(); }
    catch (err) { toast(err.message, true); busy(b, false, label); return; }
    busy(b, false);
  });
  const loadRides = async () => { rides = await store.listRides(); renderRides(); };

  /* ---------- photos ---------- */
  const renderPhotos = () => {
    $("photoList").innerHTML = photos.length ? photos.map((p, i) => `<div class="thumb" data-id="${esc(p.id)}">
      <img src="${esc(store.photoUrl(p))}" alt="" loading="lazy">
      <div class="meta">
        <input data-cap value="${esc(p.caption || "")}" placeholder="Caption" aria-label="Caption">
        <select data-size aria-label="Size"><option value="">Normal</option><option value="wide"${p.size === "wide" ? " selected" : ""}>Wide</option><option value="tall"${p.size === "tall" ? " selected" : ""}>Tall</option></select>
        <div class="acts"><button data-up ${i === 0 ? "disabled" : ""} aria-label="Move earlier">↑</button><button data-down ${i === photos.length - 1 ? "disabled" : ""} aria-label="Move later">↓</button><button data-save>Save</button><button class="del" data-del>Delete</button></div>
      </div></div>`).join("") : `<div class="empty">No photos yet. The site shows illustrated placeholders until you add some.</div>`;
  };
  const loadPhotos = async () => { photos = await store.listPhotos(); renderPhotos(); };
  const upload = async files => {
    const list = [...files].filter(f => f.type.startsWith("image/")); if (!list.length) return;
    const msg = $("upMsg"); msg.hidden = false;
    let done = 0;
    for (const f of list) {
      msg.textContent = `Uploading ${done + 1} of ${list.length}…`;
      try { await store.addPhoto(f, "", ""); done++; } catch (err) { toast(err.message, true); break; }
    }
    msg.textContent = `${done} of ${list.length} uploaded.`;
    await loadPhotos(); if (done) toast(done === 1 ? "Photo added" : `${done} photos added`);
  };
  $("files").addEventListener("change", e => { upload(e.target.files); e.target.value = ""; });
  const drop = $("drop");
  ["dragenter", "dragover"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", e => upload(e.dataTransfer.files));
  $("photoList").addEventListener("click", async e => {
    const card = e.target.closest(".thumb"); if (!card) return;
    const i = photos.findIndex(p => String(p.id) === card.dataset.id); const p = photos[i]; if (!p) return;
    try {
      if (e.target.closest("[data-save]")) { await store.updatePhoto({ ...p, caption: card.querySelector("[data-cap]").value.trim(), size: card.querySelector("[data-size]").value }); toast("Photo saved"); await loadPhotos(); }
      if (e.target.closest("[data-up]") || e.target.closest("[data-down]")) {
        const j = e.target.closest("[data-up]") ? i - 1 : i + 1; const q = photos[j]; if (!q) return;
        await store.updatePhoto({ ...p, sort: q.sort }); await store.updatePhoto({ ...q, sort: p.sort }); await loadPhotos();
      }
      const del = e.target.closest("[data-del]");
      if (del) {
        if (del.dataset.confirm !== "1") { del.dataset.confirm = "1"; del.textContent = "Sure?"; setTimeout(() => { del.dataset.confirm = ""; del.textContent = "Delete"; }, 3000); return; }
        await store.deletePhoto(p); toast("Photo deleted"); await loadPhotos();
      }
    } catch (err) { toast(err.message, true); }
  });

  /* ---------- site text ---------- */
  const loadText = async () => { const s = await store.getSettings(); TEXT_KEYS.forEach(k => $("s-" + k).value = s[k] || ""); };
  $("p-text").addEventListener("submit", async e => {
    e.preventDefault();
    const v = {}; TEXT_KEYS.forEach(k => v[k] = $("s-" + k).value.trim());
    for (const k of ["instagram", "whatsapp"]) if (v[k] && !/^https:\/\//i.test(v[k])) { toast("Links need to start with https://", true); return; }
    const b = $("textSave"); busy(b, true, "Saving…");
    try { await store.saveSettings(v); toast("Text saved"); } catch (err) { toast(err.message, true); }
    busy(b, false, "Save text");
  });

  /* ---------- sign in ---------- */
  const enter = async () => {
    $("login").hidden = true; $("app").hidden = false; $("outBtn").hidden = false;
    try { await Promise.all([loadRides(), loadPhotos(), loadText()]); }
    catch (err) { toast("Couldn't load: " + err.message, true); }
  };
  const showLogin = () => { $("login").hidden = false; $("app").hidden = true; $("outBtn").hidden = true; };
  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault(); const b = $("loginBtn"); busy(b, true, "Signing in…"); $("loginErr").hidden = true;
    try { await store.signIn($("email").value.trim(), $("password").value); $("password").value = ""; await enter(); }
    catch (err) { $("loginErr").textContent = "That email and password didn't work. " + err.message; $("loginErr").hidden = false; }
    busy(b, false, "Sign in");
  });
  $("demoBtn").addEventListener("click", async () => { await store.signIn(); enter(); });
  $("outBtn").addEventListener("click", async () => { await store.signOut(); showLogin(); });
  $("resetBtn").addEventListener("click", async () => { await store.reset(); await store.signIn(); await enter(); toast("Demo reset"); });

  window.CC_STORE_READY.then(async s => {
    store = s;
    const demo = s.mode === "demo";
    $("demoNote").hidden = !demo; $("resetWrap").hidden = !demo;
    $("loginForm").hidden = demo; $("demoBtn").hidden = !demo;
    (await s.session()) ? enter() : showLogin();
  });
}
