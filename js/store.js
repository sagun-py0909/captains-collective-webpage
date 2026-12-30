/* Content store: Supabase when configured, otherwise a demo store
   kept in this browser's localStorage. Both expose the same API. */
(function () {
  const cfg = window.CC_CONFIG || {};

  const DEFAULT_SETTINGS = {
    motto: "Roads Beyond Routine",
    tagline: "Hyderabad's riding crew. A community, not a competition.",
    about: "We ride to get off the usual routes, look out for each other on the road, and welcome new riders on every ride. It's a community, not a competition.",
    stat_followers: "1,700+",
    stat_riders: "20+",
    instagram: "https://www.instagram.com/captains.collective/",
    whatsapp: ""
  };

  const SAMPLE_RIDES = [
    { date: "2026-12-13", title: "Sunday breakfast run", route: "City loop", meet: "Meeting point TBC", time: "06:00", km: 60, level: "Easy" },
    { date: "2027-01-03", title: "New year opener", route: "Destination TBC", meet: "Meeting point TBC", time: "05:30", km: 120, level: "Moderate" },
    { date: "2027-01-17", title: "Weekend hill ride", route: "Destination TBC", meet: "Meeting point TBC", time: "05:00", km: 180, level: "Moderate" },
    { date: "2027-01-31", title: "Breakfast run", route: "City loop", meet: "Meeting point TBC", time: "06:00", km: 50, level: "Easy" },
    { date: "2027-02-13", title: "Overnight tour", route: "Destination TBC", meet: "Meeting point TBC", time: "05:00", km: 450, level: "Long haul" }
  ].map((r, i) => ({ ...r, id: "s" + i, sample: true }));

  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  /* shrink a photo before saving: keeps uploads small and fast */
  const resize = (file, max, q) => new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error("Couldn't process that photo.")), "image/jpeg", q);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("That file isn't an image this browser can read.")); };
    img.src = url;
  });

  /* ---------- demo store ---------- */
  function demoStore() {
    const K = "cc-demo-v2";
    const mem = {};
    const load = () => {
      try { const s = JSON.parse(localStorage.getItem(K) || "null"); if (s) return s; } catch (e) {}
      return mem.s || { settings: { ...DEFAULT_SETTINGS }, rides: SAMPLE_RIDES.map(r => ({ ...r })), photos: [], authed: false };
    };
    const save = s => { mem.s = s; try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) { if (e && /quota/i.test(e.name + e.message)) throw new Error("This browser is out of room for demo photos. Remove a few and try again."); } };

    const shrink = file => resize(file, 1000, 0.72).then(b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }));

    return {
      mode: "demo",
      async getSettings() { return { ...DEFAULT_SETTINGS, ...load().settings }; },
      async saveSettings(v) { const s = load(); s.settings = { ...s.settings, ...v }; save(s); },
      async listRides() { return load().rides.slice(); },
      async saveRide(r) { const s = load(); if (r.id) s.rides = s.rides.map(x => x.id === r.id ? { ...r, sample: false } : x); else s.rides.push({ ...r, id: uid() }); save(s); },
      async deleteRide(id) { const s = load(); s.rides = s.rides.filter(x => x.id !== id); save(s); },
      async listPhotos() { return load().photos.slice().sort((a, b) => a.sort - b.sort); },
      photoUrl(p) { return p.data; },
      async addPhoto(file, caption, size) { const data = await shrink(file); const s = load(); const sort = s.photos.reduce((m, p) => Math.max(m, p.sort), 0) + 1; s.photos.push({ id: uid(), data, caption, size, sort }); save(s); },
      async updatePhoto(p) { const s = load(); s.photos = s.photos.map(x => x.id === p.id ? { ...x, caption: p.caption, size: p.size, sort: p.sort } : x); save(s); },
      async deletePhoto(p) { const s = load(); s.photos = s.photos.filter(x => x.id !== p.id); save(s); },
      async session() { return load().authed ? { email: "demo" } : null; },
      async signIn() { const s = load(); s.authed = true; save(s); return { email: "demo" }; },
      async signOut() { const s = load(); s.authed = false; save(s); },
      async reset() { try { localStorage.removeItem(K); } catch (e) {} delete mem.s; }
    };
  }

  /* ---------- Supabase store ---------- */
  function supaStore() {
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    const bucket = cfg.photoBucket || "gallery";
    const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
    const clean = r => ({ date: r.date, title: r.title, route: r.route, meet: r.meet, time: r.time || null, km: r.km === "" || r.km == null ? null : Number(r.km), level: r.level });

    return {
      mode: "live",
      async getSettings() {
        const rows = ok(await sb.from("settings").select("key,value"));
        const out = { ...DEFAULT_SETTINGS }; rows.forEach(r => out[r.key] = r.value ?? ""); return out;
      },
      async saveSettings(v) { ok(await sb.from("settings").upsert(Object.entries(v).map(([key, value]) => ({ key, value })))); },
      async listRides() { return ok(await sb.from("rides").select("*").order("date")); },
      async saveRide(r) { if (r.id) ok(await sb.from("rides").update(clean(r)).eq("id", r.id)); else ok(await sb.from("rides").insert(clean(r))); },
      async deleteRide(id) { ok(await sb.from("rides").delete().eq("id", id)); },
      async listPhotos() { return ok(await sb.from("photos").select("*").order("sort")); },
      photoUrl(p) { return sb.storage.from(bucket).getPublicUrl(p.path).data.publicUrl; },
      async addPhoto(file, caption, size) {
        const blob = await resize(file, 1800, 0.82);
        const path = `${new Date().getFullYear()}/${uid()}.jpg`;
        ok(await sb.storage.from(bucket).upload(path, blob, { contentType: "image/jpeg", upsert: false }));
        const last = ok(await sb.from("photos").select("sort").order("sort", { ascending: false }).limit(1));
        ok(await sb.from("photos").insert({ path, caption, size, sort: (last[0]?.sort || 0) + 1 }));
      },
      async updatePhoto(p) { ok(await sb.from("photos").update({ caption: p.caption, size: p.size, sort: p.sort }).eq("id", p.id)); },
      async deletePhoto(p) { ok(await sb.from("photos").delete().eq("id", p.id)); await sb.storage.from(bucket).remove([p.path]); },
      async session() { const { data } = await sb.auth.getSession(); return data.session ? { email: data.session.user.email } : null; },
      async signIn(email, password) { const d = ok(await sb.auth.signInWithPassword({ email, password })); return { email: d.user.email }; },
      async signOut() { await sb.auth.signOut(); }
    };
  }

  const live = cfg.supabaseUrl && cfg.supabaseAnonKey;
  window.CC_STORE_READY = new Promise((resolve) => {
    if (!live) return resolve(demoStore());
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js";
    s.onload = () => resolve(supaStore());
    s.onerror = () => { console.warn("Supabase library failed to load; showing demo content."); resolve(demoStore()); };
    document.head.appendChild(s);
  });
  window.CC_DEFAULTS = DEFAULT_SETTINGS;
})();
