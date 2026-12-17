// Biology backgrounds for the "glass on picture" look.
// Each scene is drawn as an SVG in the browser (original art: no copyright problems, tiny, works in China).
// To add your own photos, put them in img/bg/ and list them in CLASSHUB_CONFIG.BACKGROUND_PHOTOS.
(function () {
  const W = 1600, H = 1000;
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  const svg = (bg, body, name) => ({ name, url: "url(\"data:image/svg+xml;utf8," + encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' preserveAspectRatio='xMidYMid slice'>
     <defs><filter id='b' x='-1' y='-1' width='3' height='3'><feGaussianBlur stdDeviation='3'/></filter><filter id='bb' x='-1' y='-1' width='3' height='3'><feGaussianBlur stdDeviation='18'/></filter></defs>
     ${bg}${body}</svg>`) + "\")" });
  const grad = (a, b) => `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs><rect width='${W}' height='${H}' fill='url(#g)'/>`;

  const scenes = {
    dna() {
      let s = "";
      for (const [cx, amp, col, op] of [[0.28, 120, "#7dd3fc", .9], [0.78, 90, "#c4b5fd", .55]]) {
        const p1 = [], p2 = [];
        for (let y = -50; y <= H + 50; y += 10) { const t = y / 70; p1.push(`${W * cx + amp * Math.sin(t)},${y}`); p2.push(`${W * cx + amp * Math.sin(t + Math.PI)},${y}`); }
        for (let y = -50; y <= H + 50; y += 35) { const t = y / 70; const a = W * cx + amp * Math.sin(t), b = W * cx + amp * Math.sin(t + Math.PI);
          s += `<line x1='${a}' y1='${y}' x2='${b}' y2='${y}' stroke='${["#f472b6", "#facc15", "#4ade80", "#60a5fa"][Math.abs(Math.round(y / 35)) % 4]}' stroke-width='7' stroke-linecap='round' opacity='${op}'/>`; }
        s += `<polyline points='${p1.join(" ")}' fill='none' stroke='${col}' stroke-width='14' opacity='${op}'/><polyline points='${p2.join(" ")}' fill='none' stroke='${col}' stroke-width='14' opacity='${op}'/>`;
      }
      return svg(grad("#0b1e4a", "#3b1a6b"), `<circle cx='1200' cy='200' r='300' fill='#6366f1' opacity='.35' filter='url(#bb)'/>` + s, "DNA double helix");
    },
    cells() {
      const r = rng(7); let s = "";
      for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H, rad = 40 + r() * 60;
        s += `<g opacity='.85'><circle cx='${x}' cy='${y}' r='${rad}' fill='#bbf7d0' fill-opacity='.35' stroke='#ecfccb' stroke-width='4'/><circle cx='${x + rad * .15}' cy='${y - rad * .1}' r='${rad * .3}' fill='#a855f7' fill-opacity='.55'/><circle cx='${x + rad * .2}' cy='${y - rad * .12}' r='${rad * .08}' fill='#3b0764'/></g>`; }
      return svg(grad("#0f766e", "#65a30d"), s, "Animal cells");
    },
    leaf() {
      const r = rng(3); let s = `<path d='M-100 900 Q 700 500 1700 80' stroke='#ecfccb' stroke-width='18' fill='none' opacity='.8'/>`;
      for (let i = 0; i < 16; i++) { const t = i / 16, x = -100 + 1800 * t, y = 900 - 820 * t - 120 * Math.sin(t * Math.PI);
        s += `<path d='M${x} ${y} q ${120 + r() * 120} ${-200 - r() * 120} ${260 + r() * 160} ${-260}' stroke='#d9f99d' stroke-width='6' fill='none' opacity='.6'/><path d='M${x} ${y} q ${-60 - r() * 80} ${160 + r() * 80} ${-40} ${300}' stroke='#d9f99d' stroke-width='6' fill='none' opacity='.5'/>`; }
      for (let i = 0; i < 90; i++) s += `<ellipse cx='${r() * W}' cy='${r() * H}' rx='22' ry='12' transform='rotate(${r() * 180})' fill='#4ade80' opacity='.35' transform-origin='center'/>`;
      return svg(grad("#14532d", "#4d7c0f"), s, "Leaf veins and chloroplasts");
    },
    neurons() {
      const r = rng(11); let s = "";
      for (let n = 0; n < 9; n++) { const x = r() * W, y = r() * H;
        for (let k = 0; k < 7; k++) { let px = x, py = y, a = r() * Math.PI * 2, d = "M" + x + " " + y;
          for (let j = 0; j < 6; j++) { a += (r() - .5) * .9; px += Math.cos(a) * 45; py += Math.sin(a) * 45; d += ` L${px} ${py}`; }
          s += `<path d='${d}' stroke='#f0abfc' stroke-width='3' fill='none' opacity='.7'/>`; }
        s += `<circle cx='${x}' cy='${y}' r='26' fill='#f5d0fe' opacity='.9'/><circle cx='${x}' cy='${y}' r='60' fill='#e879f9' opacity='.35' filter='url(#bb)'/>`; }
      for (let i = 0; i < 120; i++) s += `<circle cx='${r() * W}' cy='${r() * H}' r='${1 + r() * 2.5}' fill='#fff' opacity='${.3 + r() * .6}'/>`;
      return svg(grad("#1e0b3a", "#0f172a"), s, "Neurones");
    },
    blood() {
      const r = rng(5); let s = "";
      for (let i = 0; i < 45; i++) { const x = r() * W, y = r() * H, rad = 50 + r() * 40, rot = r() * 180;
        s += `<g transform='translate(${x} ${y}) rotate(${rot}) scale(1 ${.5 + r() * .5})'><circle r='${rad}' fill='#ef4444'/><circle r='${rad * .55}' fill='#b91c1c' filter='url(#b)'/></g>`; }
      return svg(grad("#7f1d1d", "#fb7185"), s, "Red blood cells");
    },
    mito() {
      const r = rng(9); let s = "";
      for (let i = 0; i < 14; i++) { const x = r() * W, y = r() * H, rot = r() * 180;
        let cr = ""; for (let k = -3; k <= 3; k++) cr += `<path d='M${k * 28} -55 q 18 40 0 ${70}' stroke='#fde68a' stroke-width='5' fill='none'/>`;
        s += `<g transform='translate(${x} ${y}) rotate(${rot})' opacity='.85'><ellipse rx='150' ry='70' fill='#fb923c' stroke='#fed7aa' stroke-width='8'/>${cr}</g>`; }
      return svg(grad("#7c2d12", "#ea580c"), s, "Mitochondria");
    }
  };

  const CFG = window.CLASSHUB_CONFIG || {};
  const list = Object.values(scenes).map(f => f());
  (CFG.BACKGROUND_PHOTOS || []).forEach(p => list.push({ name: p.name || "Photo", url: `url("${p.src}")` }));
  let i = Math.floor(Math.random() * list.length);
  function apply() {
    document.body.style.setProperty("--photo", list[i].url);
    const c = document.getElementById("bg-name"); if (c) c.textContent = list[i].name;
  }
  window.BG = { next() { i = (i + 1) % list.length; apply(); }, apply };
})();
