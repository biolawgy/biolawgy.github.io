// Moving video backgrounds (js/videos.js), with photos (js/photos.js) as a fallback.
// Credits are in CREDITS.md. The chip at the bottom left changes the video.
(function () {
  const vids = window.BG_VIDEOS || [];
  const list = vids.length ? vids : (window.BG_PHOTOS || []);
  const isVideo = vids.length > 0;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let cur = -1, vEl = null;
  const rand = n => Math.floor(Math.random() * n);
  const abs = s => new URL(s, location.href).href;
  function label(p) {
    const n = document.getElementById("bg-name"); if (n) n.textContent = p.name;
    const c = document.getElementById("bg-credit"); if (c) { c.href = p.page; c.title = (isVideo ? "Video: " : "Photo: ") + p.credit; }
  }
  function show(i) {
    if (!list.length) return;
    cur = i; const p = list[i]; label(p);
    if (!isVideo) {
      const img = new Image();
      img.onload = () => document.body.style.setProperty("--photo", `url("${abs(p.src)}")`);
      img.src = p.src; return;
    }
    const ph = window.BG_PHOTOS || [];
    if (ph.length && !document.body.style.getPropertyValue("--photo")) { const q = ph[rand(ph.length)]; const im = new Image(); im.onload = () => document.body.style.setProperty("--photo", `url("${abs(q.src)}")`); im.src = q.src; }
    if (still) return;
    if (!vEl) {
      vEl = document.createElement("video");
      vEl.id = "bg-video"; vEl.muted = true; vEl.loop = true; vEl.autoplay = true; vEl.playsInline = true;
      vEl.setAttribute("playsinline", ""); vEl.setAttribute("aria-hidden", "true");
      document.body.prepend(vEl);
    }
    vEl.classList.remove("on");
    vEl.src = p.src;
    vEl.onerror = () => { vEl.classList.remove("on"); document.body.classList.remove("has-video"); };
    vEl.oncanplay = () => { vEl.classList.add("on"); document.body.classList.add("has-video"); };
    vEl.play().catch(() => {});
  }
    window.BG = {
    apply() { show(rand(list.length)); },
    next() { if (list.length > 1) { let i; do { i = rand(list.length); } while (i === cur); show(i); } },
    forUnit(u) {
      if (isVideo) { if (cur < 0) this.apply(); return; }
      const m = list.map((p, i) => [p, i]).filter(([p]) => p.units.includes(u)).map(([, i]) => i);
      if (m.length) { if (!m.includes(cur)) show(m[rand(m.length)]); } else if (cur < 0) this.apply();
    }
  };
  document.addEventListener("visibilitychange", () => { if (vEl) document.hidden ? vEl.pause() : vEl.play().catch(() => {}); });
})();
