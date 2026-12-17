// Glass-on-photo backgrounds. Photos are listed in js/photos.js (credits in CREDITS.md).
// BG.forUnit(n) shows a photo that fits syllabus unit n (used with the key term of the day).
(function () {
  const list = window.BG_PHOTOS || [];
  let cur = -1;
  function show(i) {
    if (!list.length) return;
    cur = i; const p = list[i];
    const img = new Image();
    img.onload = () => document.body.style.setProperty("--photo", `url("${new URL(p.src, location.href).href}")`);
    img.src = p.src;
    const n = document.getElementById("bg-name"); if (n) n.textContent = p.name;
    const c = document.getElementById("bg-credit"); if (c) { c.href = p.page; c.title = "Photo: " + p.credit; }
  }
  const rand = arr => arr[Math.floor(Math.random() * arr.length)];
  window.BG = {
    apply() { show(Math.floor(Math.random() * list.length)); },
    next() { if (list.length > 1) { let i; do { i = Math.floor(Math.random() * list.length); } while (i === cur); show(i); } },
    forUnit(u) {
      const m = list.map((p, i) => [p, i]).filter(([p]) => p.units.includes(u)).map(([, i]) => i);
      if (m.length) { if (!m.includes(cur)) show(rand(m)); } else if (cur < 0) this.apply();
    }
  };
})();
