/* Public site: intro, motion, and content from the store. */
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const motion = document.documentElement.classList.contains("anim");
  const parse = d => { const [y, m, dd] = String(d).split("-").map(Number); return new Date(y, m - 1, dd); };
  const at = r => { const d = parse(r.date); if (r.time) { const [h, m] = r.time.split(":").map(Number); d.setHours(h, m || 0); } else d.setHours(6, 0); return d; };
  const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const fmtTime = t => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  const safeUrl = u => /^https:\/\//i.test(u || "") ? u : "";
  const two = n => String(n).padStart(2, "0");

  /* ---------- intro gauge (once per visit) ---------- */
  const intro = $("intro");
  let seen = false; try { seen = sessionStorage.getItem("cc-intro") === "1"; } catch (e) {}
  if (motion && !seen) {
    const ticks = $("ticks"), nums = $("nums"); let t = "", n = "";
    for (let i = 0; i <= 8; i++) {
      const a = (-135 + i * (270 / 8)) * Math.PI / 180, s = Math.sin(a), c = -Math.cos(a);
      t += `<line x1="${200 + s * 146}" y1="${200 + c * 146}" x2="${200 + s * 128}" y2="${200 + c * 128}"/>`;
      n += `<text x="${200 + s * 108}" y="${200 + c * 108 + 8}">${i}</text>`;
    }
    ticks.innerHTML = t; nums.innerHTML = n;
    intro.hidden = false; document.body.style.overflow = "hidden";
    const gears = ["First gear", "Second gear", "Third gear", "Top gear"]; let g = 0;
    const gi = setInterval(() => { g = Math.min(g + 1, gears.length - 1); $("gear").textContent = gears[g]; }, 520);
    const end = () => { clearInterval(gi); intro.classList.add("done"); document.body.style.overflow = ""; try { sessionStorage.setItem("cc-intro", "1"); } catch (e) {} setTimeout(() => intro.hidden = true, 700); };
    intro.addEventListener("click", end); document.addEventListener("keydown", function k() { end(); document.removeEventListener("keydown", k); });
    setTimeout(end, 2600);
  }

  /* ---------- nav ---------- */
  const top = $("top");
  const onScroll = () => top.classList.toggle("solid", scrollY > innerHeight * 0.6);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const dr = $("drawer"), mb = $("menuBtn");
  const setMenu = o => { dr.classList.toggle("open", o); mb.setAttribute("aria-expanded", o); document.body.style.overflow = o ? "hidden" : ""; };
  mb.addEventListener("click", () => setMenu(true));
  $("menuClose").addEventListener("click", () => setMenu(false));
  dr.addEventListener("click", e => { if (e.target.tagName === "A") setMenu(false); });

  /* ---------- section rail + reveal ---------- */
  const railLinks = [...document.querySelectorAll(".rail a")];
  if ("IntersectionObserver" in window) {
    const railObs = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) railLinks.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("main section[id]").forEach(s => railObs.observe(s));
    if (motion) {
      const revObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); revObs.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
      document.querySelectorAll(".rv").forEach(el => revObs.observe(el));
    }
  } else document.querySelectorAll(".rv").forEach(el => el.classList.add("in"));

  /* ---------- rides ---------- */
  let rides = [], current = null, tick = null;
  const sampleTag = r => r.sample ? ' <span class="tag">Sample</span>' : "";
  const renderRide = r => {
    clearInterval(tick);
    if (!r) { $("next").innerHTML = `<div class="empty">No ride planned yet. Watch Instagram for the next one.</div>`; return; }
    const d = parse(r.date), past = at(r) < new Date();
    const meet = [r.meet, fmtTime(r.time)].filter(Boolean).join(", ") || "To be announced";
    $("next").innerHTML = `<div class="next">
      <div><span class="kicker">${past ? "Past ride" : r === upcoming()[0] ? "Next ride" : "Coming up"}${sampleTag(r)}</span>
        <h3>${esc(r.title)}</h3>
        <dl><dt>Date</dt><dd>${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}</dd>
        <dt>Route</dt><dd>${esc(r.route || "To be announced")}${r.km ? " · " + esc(r.km) + " km" : ""}</dd>
        <dt>Meet</dt><dd>${esc(meet)}</dd></dl>
        ${r.level ? `<span class="lvl">${esc(r.level)}</span>` : ""}</div>
      <div class="clock" id="clock"></div></div>`;
    const draw = () => {
      const c = $("clock"); if (!c) return;
      if (past) { c.innerHTML = `<div class="word">Ridden</div>`; return; }
      const ms = at(r) - new Date();
      if (ms <= 0) { c.innerHTML = `<div class="word">Riding today</div>`; return; }
      const dd = Math.floor(ms / 864e5), hh = Math.floor(ms / 36e5) % 24, mm = Math.floor(ms / 6e4) % 60;
      c.innerHTML = `<div><b>${two(dd)}</b><span>days</span></div><div><b>${two(hh)}</b><span>hours</span></div><div><b>${two(mm)}</b><span>minutes</span></div>`;
    };
    draw(); tick = setInterval(draw, 30000);
  };
  const upcoming = () => rides.filter(r => parse(r.date) >= today());
  const past = () => rides.filter(r => parse(r.date) < today()).reverse();
  const renderChips = () => {
    const up = upcoming(), pa = past().slice(0, 6);
    const chip = (r, cls) => `<button class="chip ${cls}" data-id="${esc(r.id)}" aria-pressed="${r === current}">${esc(r.title)} · ${parse(r.date).getDate()} ${MONTHS[parse(r.date).getMonth()]}</button>`;
    $("chips").innerHTML = (up.length ? `<span class="lab">Coming up</span>${up.map(r => chip(r, "")).join("")}` : "") + (pa.length ? `<span class="lab" style="margin-left:8px">Ridden</span>${pa.map(r => chip(r, "past")).join("")}` : "");
    $("chips").hidden = !up.length && !pa.length;
  };
  $("chips").addEventListener("click", e => {
    const b = e.target.closest(".chip"); if (!b) return;
    current = rides.find(r => String(r.id) === b.dataset.id); renderRide(current); renderChips();
  });

  /* ---------- gallery ---------- */
  let list = [], urlOf = () => "", cur = 0;
  const TONES = [["#3a1b26", "#ffb347"], ["#5e2a1a", "#f2701f"], ["#1b1d24", "#f7d77e"], ["#33211a", "#ff8a2a"]];
  const placeholder = t => { const [a, b] = TONES[t % TONES.length]; return `<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="400" height="500" fill="${a}"/><circle cx="200" cy="230" r="70" fill="${b}" opacity=".95"/>
    <path d="M0 270 L70 220 L130 250 L200 200 L270 250 L330 215 L400 245 V500 H0Z" fill="#000" opacity=".35"/>
    <path d="M140 500 C180 400 195 330 198 280 L202 280 C205 330 220 400 260 500Z" fill="#000" opacity=".55"/>
    <use href="#rider" transform="translate(205 360) scale(.9)"/></svg>`; };
  const media = p => p.placeholder ? placeholder(p.tone) : `<img src="${esc(urlOf(p))}" alt="${esc(p.caption || "Ride photo")}" loading="lazy">`;
  const gal = $("gal");
  const renderGallery = photos => {
    list = photos.length ? photos : Array.from({ length: 8 }, (_, i) => ({ placeholder: true, tone: i, caption: "" }));
    $("galNote").hidden = !!photos.length;
    gal.innerHTML = list.map((p, i) => `<button data-i="${i}" aria-label="Open photo ${i + 1}">${media(p)}${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ""}</button>`).join("");
    updCount();
  };
  const items = () => [...gal.children];
  const nearest = () => { if (gal.scrollLeft < 8) return 0; if (gal.scrollLeft + gal.clientWidth >= gal.scrollWidth - 8) return list.length - 1; const mid = gal.scrollLeft + gal.clientWidth / 2; let best = 0, bd = Infinity; items().forEach((el, i) => { const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } }); return best; };
  const updCount = () => { $("gCount").textContent = `${two(nearest() + 1)} / ${two(list.length)}`; };
  const go = i => { const el = items()[Math.max(0, Math.min(list.length - 1, i))]; if (el) gal.scrollTo({ left: el.offsetLeft - (gal.clientWidth - el.offsetWidth) / 2, behavior: motion ? "smooth" : "auto" }); };
  $("gPrev").addEventListener("click", () => go(nearest() - 1));
  $("gNext").addEventListener("click", () => go(nearest() + 1));
  gal.addEventListener("scroll", () => requestAnimationFrame(updCount), { passive: true });
  gal.addEventListener("keydown", e => { if (e.key === "ArrowRight") { e.preventDefault(); go(nearest() + 1); } if (e.key === "ArrowLeft") { e.preventDefault(); go(nearest() - 1); } });

  const lb = $("lb");
  const openLb = i => {
    if (!list.length) return; cur = (i + list.length) % list.length; const p = list[cur];
    $("lbFrame").innerHTML = media(p); $("lbCap").textContent = `${p.caption || "Ride photo"} · ${cur + 1} of ${list.length}`;
    if (!lb.open) { try { lb.showModal(); } catch (e) { lb.setAttribute("open", ""); } }
  };
  gal.addEventListener("click", e => { const b = e.target.closest("button[data-i]"); if (b) openLb(+b.dataset.i); });
  $("lbPrev").addEventListener("click", () => openLb(cur - 1));
  $("lbNext").addEventListener("click", () => openLb(cur + 1));
  $("lbClose").addEventListener("click", () => lb.close());
  lb.addEventListener("click", e => { if (e.target === lb) lb.close(); });
  document.addEventListener("keydown", e => { if (!lb.open) return; if (e.key === "ArrowLeft") openLb(cur - 1); if (e.key === "ArrowRight") openLb(cur + 1); });

  renderGallery([]);

  /* ---------- content ---------- */
  window.CC_STORE_READY.then(async store => {
    urlOf = p => store.photoUrl(p);
    try {
      const s = await store.getSettings();
      document.querySelectorAll("[data-k]").forEach(el => { const v = s[el.dataset.k]; if (v) el.textContent = v; });
      if (s.motto) {
        const w = s.motto.trim().split(/\s+/), last = w.length > 1 ? w.pop() : "";
        const h = $("heroTitle"); h.innerHTML = `<span class="l1"></span><span class="l2"></span>`;
        h.children[0].textContent = w.join(" "); h.children[1].textContent = last ? last.replace(/\.?$/, ".") : "";
      }
      const ig = safeUrl(s.instagram); if (ig) document.querySelectorAll("a.ig").forEach(a => a.href = ig);
      const wa = safeUrl(s.whatsapp); if (wa) { $("waBtn").href = wa; $("waBtn").hidden = false; }
    } catch (e) { console.warn(e); }
    try {
      rides = (await store.listRides()).filter(r => !isNaN(parse(r.date))).sort((a, b) => parse(a.date) - parse(b.date));
    } catch (e) { console.warn(e); }
    current = upcoming()[0] || past()[0] || null;
    renderRide(current); renderChips();
    try { renderGallery(await store.listPhotos()); } catch (e) { console.warn(e); }
  });
}
