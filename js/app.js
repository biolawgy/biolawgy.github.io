// ClassHub app: simple hash router + views. No build step needed.
(function () {
  const CFG = window.CLASSHUB_CONFIG;
  const $app = document.getElementById("app");
  const DAYS = [null, ["Mon", "周一"], ["Tue", "周二"], ["Wed", "周三"], ["Thu", "周四"], ["Fri", "周五"], ["Sat", "周六"], ["Sun", "周日"]];
  let me = null, navClasses = [];

  // ------------------------------------------------------------ helpers
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const T = (en, zh) => `${esc(en)}<span class="zh">${esc(zh)}</span>`;
  const safeUrl = u => /^(https?:|data:)/i.test(u || "") ? u : "#";
  const fmtDate = iso => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  const todayNum = () => { const d = new Date().getDay(); return d === 0 ? 7 : d; };
  function toast(msg) { const t = document.getElementById("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200); }
  function formData(form) { return Object.fromEntries(new FormData(form).entries()); }
  // Wrap a form submit: shows errors under the form, disables the button while busy.
  function onSubmit(form, fn) {
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const btn = form.querySelector("button[type=submit]"), err = form.querySelector(".error");
      if (err) err.textContent = "";
      if (btn) btn.disabled = true;
      try { await fn(formData(form), form); } catch (x) { if (err) err.textContent = x.message; else toast(x.message); }
      finally { if (btn) btn.disabled = false; }
    });
  }
  const isTeacherOf = c => me && c && c.teacher_id === me.id;

  // -------------------------------------------------------------- shell
  function renderShell() {
    document.getElementById("site-name").textContent = CFG.SITE_NAME;
    document.title = CFG.SITE_NAME;
    const box = document.getElementById("userbox");
    box.innerHTML = me ? `<span>${esc(me.full_name)}</span><span class="role">${me.role === "teacher" ? "Teacher 老师" : "Student 学生"}</span><button id="logout">Log out 退出</button>` : "";
    if (me) document.getElementById("logout").onclick = async () => { await API.signOut(); me = null; location.hash = "#/"; route(); };
    const tn = document.getElementById("topnav");
    tn.innerHTML = me ? `<a href="#/" class="${/^#?\/?$/.test(location.hash) ? "on" : ""}">Home 首页</a>` +
      (navClasses || []).map(c => `<a href="#/class/${esc(c.id)}" class="${location.hash.includes(c.id) ? "on" : ""}">${esc(c.name)}</a>`).join("") : "";
    const banner = document.getElementById("demo-banner");
    if (API.mode === "demo") {
      banner.hidden = false;
      banner.innerHTML = `<b>Demo mode 演示模式</b> — data is saved only in this browser. <button class="ghost" id="reset-demo">Reset demo</button>`;
      document.getElementById("reset-demo").onclick = async () => { await API.resetDemo(); me = null; location.hash = "#/"; route(); toast("Demo reset"); };
    }
  }

  // ------------------------------------------------------------- router
  async function route() { Busy.start(); try { await routePage(); } finally { Busy.stop(); } }
  async function routePage() {
    try {
      document.body.classList.remove("in-space");
      me = await API.currentUser();
      navClasses = me ? await API.listClasses() : [];
      renderShell();
      if (!me) return viewAuth();
      const parts = location.hash.replace(/^#\/?/, "").split("/");
      if (parts[0] === "class" && parts[1]) return await viewClass(parts[1], parts[2] || "announcements", parts[3] ? decodeURIComponent(parts[3]) : "");
      return await viewDashboard();
    } catch (x) {
      $app.innerHTML = `<div class="card"><h2>Something went wrong</h2><p class="error">${esc(x.message)}</p><a href="#/">Back to home</a></div>`;
    }
  }
  window.addEventListener("hashchange", route);

  // --------------------------------------------------------------- auth
  function viewAuth(tab = "login") {
    const demo = API.mode === "demo";
    $app.innerHTML = `
      <div class="auth-wrap">
      <div class="auth-hero onphoto">
        <div class="kicker" style="color:rgba(255,255,255,.85)">A Level Biology 9700</div>
        <h1>Biology.<br>Made clear.</h1>
        <p>Your lessons, notes, key terms and announcements in one place.<br>课程、笔记、关键词和公告，一站搞定。</p>
      </div>
      <div class="auth card">
        <h2 style="font-size:1.5rem">${T("Welcome", "欢迎")}</h2>
        <div class="tabs">
          <a href="javascript:void 0" data-tab="login" class="${tab === "login" ? "active" : ""}">${T("Log in", "登录")}</a>
          <a href="javascript:void 0" data-tab="signup" class="${tab === "signup" ? "active" : ""}">${T("New student", "学生注册")}</a>
        </div>
        ${tab === "login" ? `
        <form id="f-login">
          <label>${T("Username", "用户名")}</label><input name="login" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="e.g. tom.wang">
          <p class="small muted" style="margin:.2rem 0 .4rem">Your username is <b>firstname.surname</b>, e.g. <b>tom.wang</b>. 用户名格式：英文名.姓，例如 tom.wang</p>
          <label>${T("Password", "密码")}</label><input name="password" type="password" required autocomplete="current-password">
          <div class="actions"><button type="submit">${T("Log in", "登录")}</button></div>
          <p class="error"></p>
        </form>
        ${demo ? `<hr><p class="small muted">Try the demo 试用:</p><div class="row">
          <button class="ghost" id="demo-t">Teacher view 老师</button><button class="ghost" id="demo-s">Student view 学生</button></div>` : ""}
        ` : `
        <form id="f-signup">
          <label>${T("English first name", "英文名")}</label><input name="first" required pattern="[A-Za-z][A-Za-z \\-']*" title="English letters only 只能用英文字母" placeholder="e.g. Tom">
          <label>${T("English surname", "英文姓（拼音）")}</label><input name="last" required pattern="[A-Za-z][A-Za-z \\-']*" title="English letters only 只能用英文字母" placeholder="e.g. Wang">
          <p class="small muted" id="uname-hint"></p>
          <label>${T("Password (6+ characters)", "密码（至少6位）")}</label><input name="password" type="password" minlength="6" required autocomplete="new-password">
          <label>${T("Class code (from your teacher)", "班级代码")}</label><input name="code" required style="text-transform:uppercase">
          <div class="actions"><button type="submit">${T("Create account", "注册")}</button></div>
          <p class="error"></p>
        </form>`}
      </div></div>`;
    $app.querySelectorAll("[data-tab]").forEach(a => a.onclick = () => viewAuth(a.dataset.tab));
    const fl = document.getElementById("f-login");
    if (fl) onSubmit(fl, async d => { await API.signIn(d.login, d.password); route(); });
    const fs = document.getElementById("f-signup");
    if (fs) {
      const tidy = v => String(v || "").trim().replace(/\s+/g, " ").replace(/\b\w/g, ch => ch.toUpperCase());
      const uname = d => (String(d.first || "") + "." + String(d.last || "")).toLowerCase().replace(/[^a-z.]/g, "");
      const hint = () => { const d = formData(fs); document.getElementById("uname-hint").textContent = d.first && d.last ? `Your username 你的用户名: ${uname(d)}` : ""; };
      fs.addEventListener("input", hint);
      onSubmit(fs, async d => {
        const login = uname(d);
        try { await API.signUp({ name: tidy(d.first) + " " + tidy(d.last), login, password: d.password, code: d.code }); }
        catch (x) { if (/already|registered|used/i.test(x.message)) throw new Error(`The username "${login}" is already used. Ask your teacher. 用户名已被使用，请告诉老师。`); throw x; }
        alert(`Your username is: ${login}\nPlease remember it. 请记住你的用户名。`);
        route();
      });
    }
    if (demo && fl) {
      document.getElementById("demo-t").onclick = async () => { await API.signIn("teacher@demo", "demo"); route(); };
      document.getElementById("demo-s").onclick = async () => { await API.signIn("tom.wang", "demo"); route(); };
    }
  }

  // ---------------------------------------------------------- dashboard
  const UNIT_LOOK = {1:["🔬","#5e5ce6","#64d2ff"],2:["🧪","#ff9f0a","#ff375f"],3:["⚙️","#30d158","#0a84ff"],4:["🫧","#64d2ff","#5e5ce6"],
    5:["🧬","#bf5af2","#ff375f"],6:["🧬","#0a84ff","#30d158"],7:["🌿","#30d158","#a2d729"],8:["❤️","#ff375f","#ff9f0a"],9:["🫁","#ff6482","#bf5af2"],
    10:["🦠","#32ade6","#30d158"],11:["🛡️","#5e5ce6","#bf5af2"],12:["⚡","#ff9f0a","#ffd60a"],13:["☀️","#ffd60a","#30d158"],14:["🌡️","#ff375f","#5e5ce6"],
    15:["🧠","#bf5af2","#0a84ff"],16:["👪","#ff9f0a","#bf5af2"],17:["🐦","#30d158","#0a84ff"],18:["🌍","#0a84ff","#30d158"],19:["✂️","#5e5ce6","#ff375f"]};
  const unitName = n => (CFG.TOPICS.find(t => parseInt(t) === n) || "Unit " + n).replace(/^\d+\s*/, "");
  const tileH = (ic, col, title) => `<div class="tile-h"><span class="ic" style="background:${col}">${ic}</span>${title}</div>`;
  function keyTermHTML(i) {
    const [u, en, zh, def] = KEY_TERMS[i];
    const [emo] = UNIT_LOOK[u] || ["📘"];
    BG.forUnit(u);
    return `${tileH("Aa", "linear-gradient(145deg,#5e5ce6,#bf5af2)", "Term of the day 每日关键词")}
        <div class="kt-term">${esc(en)}</div><div class="kt-zh zh">${esc(zh)}</div><div class="kt-def">${esc(def)}</div>
        <div class="kt-foot"><span class="unit-pill">${emo} Unit ${u} · ${esc(unitName(u))}</span></div>`;
  }

  // ---- tiles: drag the corner to resize; saved per user in this browser ----
  // ---- Infinite canvas home ("space"): pan by dragging empty space, zoom with pinch / Ctrl+wheel,
  // move panels by their title bar, resize with the corner grip, dock bar jumps to a panel. Layout autosaves.
  const SNAP = 20;
  const DEFAULT_C = { c_hero: [0, 0, 1000, 150], c_main: [0, 170, 1000, 680] };
  const DEFAULT_T = { cal: [-380, 0, 360, 460], dash: [0, 0, 620, 300], classes: [0, 320, 620, 140], due: [640, 0, 340, 460] };
  const DEFAULT_S = { kt: [0, 0, 620, 240], cal: [-380, 0, 360, 460], dash: [0, 260, 620, 180], classes: [0, 460, 620, 140], due: [640, 0, 340, 300], ann: [640, 320, 340, 280] };
  const spaceKey = () => "biolawgy_space1_" + (me ? me.id : "");
  const loadBoxes = () => { try { return JSON.parse(localStorage.getItem(spaceKey())) || {}; } catch { return {}; } };
  const saveBox = (id, b) => { const all = loadBoxes(); all[id] = b; localStorage.setItem(spaceKey(), JSON.stringify(all)); };
  const snap = v => Math.round(v / SNAP) * SNAP;
  let stackY = 0; const narrow = () => innerWidth < 760;
  function tile(id, inner, extraClass = "") {
    const saved = loadBoxes()[id];
    let phoneBox = null;
    const [x, y, w, h] = phoneBox || saved || (DEFAULT_C[id] || (me && me.role === "teacher" ? DEFAULT_T : DEFAULT_S)[id]) || [0, 0, 340, 260];
    return `<div class="card tile ${extraClass}" data-tile="${esc(id)}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${inner}
      <span class="grip" title="Drag to resize 拖动改变大小"></span></div>`;
  }
  let view = { x: 0, y: 0, z: 1 };
  const dockHTML = (items, home) => `<div class="dock">${home ? `<button id="d-home" title="Home 首页">🏠</button><span class="dock-sep"></span>` : ""}
    ${items.map(([id, ic, label]) => `<button data-go="${id}" title="${label}">${ic}</button>`).join("")}<span class="dock-sep"></span>
    <button id="d-out" title="Zoom out 缩小">−</button><span id="zoom-l" class="small">100%</span><button id="d-in" title="Zoom in 放大">＋</button>
    <button id="d-fit" title="Show everything 显示全部">⤢</button><button id="d-reset" title="Reset layout 恢复默认">↺</button></div>`;
  function bindSpace() {
    const sp = $app.querySelector(".space"), world = sp && sp.querySelector(".world"); if (!world) return;
    if (narrow()) { document.body.classList.remove("in-space"); return; } // phones: simple scrolling list, no canvas
    sp.style.top = Math.max(0, $app.getBoundingClientRect().top) + "px";
    try { view = JSON.parse(localStorage.getItem(spaceKey() + "_view" + (sp.dataset.page || ""))) || null; } catch { view = null; }
    const apply = () => { world.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.z})`; sp.style.setProperty("--gx", view.x + "px"); sp.style.setProperty("--gy", view.y + "px"); sp.style.setProperty("--gs", (SNAP * 2 * view.z) + "px"); const zl = document.getElementById("zoom-l"); if (zl) zl.textContent = Math.round(view.z * 100) + "%"; };
    const saveView = () => localStorage.setItem(spaceKey() + "_view" + (sp.dataset.page || ""), JSON.stringify(view));
    const fit = (only) => {
      const ts = only ? [only] : [...world.querySelectorAll(".tile, .home-head")];
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      ts.forEach(t => { x0 = Math.min(x0, t.offsetLeft); y0 = Math.min(y0, t.offsetTop); x1 = Math.max(x1, t.offsetLeft + t.offsetWidth); y1 = Math.max(y1, t.offsetTop + t.offsetHeight); });
      const pad = 60, W = sp.clientWidth, H = sp.clientHeight - 70;
      const z = Math.min(only ? 1.2 : 1, (W - pad * 2) / (x1 - x0), (H - pad * 2) / (y1 - y0));
      view = { z: Math.max(.25, z), x: 0, y: 0 }; view.x = W / 2 - (x0 + x1) / 2 * view.z; view.y = (H) / 2 - (y0 + y1) / 2 * view.z;
      world.classList.add("glide"); apply(); setTimeout(() => world.classList.remove("glide"), 450); saveView();
    };
    stackY = 0;
    if (!view) fit(); else apply();
    var zoomAt = (cx, cy, f) => { const r = sp.getBoundingClientRect(); cx -= r.left; cy -= r.top; const z = Math.min(2.5, Math.max(.2, view.z * f)); view.x = cx - (cx - view.x) * z / view.z; view.y = cy - (cy - view.y) * z / view.z; view.z = z; apply(); saveView(); };
    sp.addEventListener("wheel", e => {
      if (e.target.closest(".tile") && !e.ctrlKey) { const t = e.target.closest(".tile"); if (t.scrollHeight > t.clientHeight) return; }
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * .01));
      else { view.x -= e.deltaX; view.y -= e.deltaY; apply(); saveView(); }
    }, { passive: false });
    // pan by dragging empty space (mouse or one finger); pinch with two fingers to zoom
    const pts = new Map(); let pinch = null, pan = null;
    sp.addEventListener("pointerdown", e => {
      if (e.target !== sp && e.target !== world) return;
      sp.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); sp.classList.add("panning");
      if (pts.size === 1) pan = [e.clientX - view.x, e.clientY - view.y];
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: view.z }; pan = null; }
    });
    sp.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (pinch.z * d / pinch.d) / view.z); }
      else if (pan) { view.x = e.clientX - pan[0]; view.y = e.clientY - pan[1]; apply(); }
    });
    const end = e => { if (!pts.delete(e.pointerId)) return; if (pts.size < 2) pinch = null; if (pts.size === 1) { const [q] = [...pts.values()]; pan = [q[0] - view.x, q[1] - view.y]; } if (!pts.size) { pan = null; sp.classList.remove("panning"); saveView(); } };
    sp.addEventListener("pointerup", end); sp.addEventListener("pointercancel", end);
    let topZ = 5;
    world.querySelectorAll(".tile").forEach(t => {
      const id = t.dataset.tile, box = () => [t.offsetLeft, t.offsetTop, t.offsetWidth, t.offsetHeight];
      t.addEventListener("pointerdown", () => { t.style.zIndex = ++topZ; });
      // move by title bar
      const h = t;
      h.addEventListener("pointerdown", e => {
        if (e.target.closest("button, a, input, textarea, select, label, summary, .grip, [draggable=true]")) return;
        if (e.target !== t && !e.target.closest(".tile-h, .drag-h")) return;
        e.preventDefault(); h.setPointerCapture(e.pointerId); t.classList.add("moving");
        const sx = e.clientX, sy = e.clientY, ox = t.offsetLeft, oy = t.offsetTop;
        const mv = ev => { t.style.left = snap(ox + (ev.clientX - sx) / view.z) + "px"; t.style.top = snap(oy + (ev.clientY - sy) / view.z) + "px"; };
        const up = () => { h.removeEventListener("pointermove", mv); h.removeEventListener("pointerup", up); t.classList.remove("moving"); saveBox(id, box()); };
        h.addEventListener("pointermove", mv); h.addEventListener("pointerup", up);
      });
      const g = t.querySelector(".grip");
      g.addEventListener("pointerdown", e => {
        e.preventDefault(); e.stopPropagation(); g.setPointerCapture(e.pointerId); t.classList.add("resizing");
        const sx = e.clientX, sy = e.clientY, ow = t.offsetWidth, oh = t.offsetHeight;
        const mv = ev => { t.style.width = Math.max(200, snap(ow + (ev.clientX - sx) / view.z)) + "px"; t.style.height = Math.max(120, snap(oh + (ev.clientY - sy) / view.z)) + "px"; fitClasses(); };
        const up = () => { g.removeEventListener("pointermove", mv); g.removeEventListener("pointerup", up); t.classList.remove("resizing"); saveBox(id, box()); fitClasses(); };
        g.addEventListener("pointermove", mv); g.addEventListener("pointerup", up);
      });
    });
    // dock
    const dock = $app.querySelector(".dock");
    dock.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { const t = world.querySelector(`[data-tile="${b.dataset.go}"]`); if (t) { t.style.zIndex = ++topZ; fit(t); t.classList.add("flash"); setTimeout(() => t.classList.remove("flash"), 900); } });
    dock.querySelector("#d-fit").onclick = () => fit();
    dock.querySelector("#d-in").onclick = () => { const r = sp.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.2); };
    dock.querySelector("#d-out").onclick = () => { const r = sp.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / 1.2); };
    const home = dock.querySelector("#d-home"); if (home) home.onclick = () => { location.hash = "#/"; };
    dock.querySelector("#d-reset").onclick = () => { if (!confirm("Reset the layout to default? 恢复默认布局？")) return; localStorage.removeItem(spaceKey()); localStorage.removeItem(spaceKey() + "_view" + (sp.dataset.page || "")); route(); };
  }
  // Shrink the class names until they all fit inside the Classes panel.
  function fitClasses() {
    const box = document.querySelector("[data-tile=classes]"), fit = box && box.querySelector(".cls-fit"); if (!fit) return;
    let size = 18; fit.style.fontSize = size + "px";
    const avail = () => box.clientHeight - fit.offsetTop - 18;
    while (size > 6 && fit.scrollHeight > avail() - 4) { size -= 0.5; fit.style.fontSize = size + "px"; }
  }
  new ResizeObserver(() => fitClasses()).observe(document.body);
  const clsLink = c => `<a class="cls-link" href="#/class/${esc(c.id)}">${esc(c.name)}</a>`;

  // ---- calendar tile: Day / Week, like Apple Calendar ----
  function calendarHTML(slots, mode, dls = []) {
    const t = todayNum();
    const seg = `<div class="seg"><button class="${mode === "day" ? "on" : ""}" data-cal="day">Day 日</button><button class="${mode === "week" ? "on" : ""}" data-cal="week">Week 周</button></div>`;
    const col = c => `hsl(${[...c.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) * 47 % 360} 70% 60%)`;
    if (mode === "day") {
      const list = slots.filter(s => s.day === t).sort((a, b) => a.start_time.localeCompare(b.start_time));
      const dToday = dls.filter(d => new Date(d.due_at).toDateString() === new Date().toDateString());
      return `${tileH("📅", "#ff3b30", "Calendar 日历")}${seg}
        <div class="cal-date">${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</div>
        ${dToday.map(d => `<div class="ev due" style="--c:#ff3b30"><div class="ev-t">Due<br><span>${new Date(d.due_at).toTimeString().slice(0, 5)}</span></div><div><b>${esc(d.title)}</b><div class="small">${clsLink(d.cls)}</div></div></div>`).join("")}
        ${list.length ? list.map(s => `<div class="ev" style="--c:${col(s.cls)}"><div class="ev-t">${esc(s.start_time)}<br><span>${esc(s.end_time)}</span></div>
          <div>${clsLink(s.cls)}<div class="small muted">${esc(s.room)}${s.note ? " · " + esc(s.note) : ""}</div></div></div>`).join("") : `<p class="muted">No lessons today. 今天没有课。</p>`}`;
    }
    const days = [1, 2, 3, 4, 5];
    const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - (t - 1));
    const dueOn = d => { const day = new Date(monday); day.setDate(monday.getDate() + d - 1); return dls.filter(x => new Date(x.due_at).toDateString() === day.toDateString()); };
    return `${tileH("📅", "#ff3b30", "Calendar 日历")}${seg}
      <div class="wk">${days.map(d => `<div class="wk-d ${d === t ? "today" : ""}"><div class="wk-h">${DAYS[d][0]}<span class="zh"> ${DAYS[d][1]}</span></div>
        ${dueOn(d).map(x => `<div class="wk-ev due" style="--c:#ff3b30">⏰ <b>${esc(x.title)}</b><div class="small">${clsLink(x.cls)}</div></div>`).join("")}
        ${slots.filter(s => s.day === d).sort((a, b) => a.start_time.localeCompare(b.start_time)).map(s => `<div class="wk-ev" style="--c:${col(s.cls)}">
          <b>${esc(s.start_time)}</b> ${clsLink(s.cls)}<div class="small">${esc(s.room)}</div></div>`).join("")}</div>`).join("")}</div>`;
  }

  async function viewDashboard() {
    const classes = await API.listClasses();
    const teacher = me.role === "teacher";
    const per = await Promise.all(classes.map(async c => ({ c, slots: await API.listTimetable(c.id), ann: await API.listAnnouncements(c.id),
      res: await API.listResources(c.id), dls: await API.listDeadlines(c.id), studs: isTeacherOf(c) ? await API.listStudents(c.id) : [] })));
    const dls = per.flatMap(p => p.dls.map(d => ({ ...d, cls: p.c })));
    const dueSoon = dls.filter(d => Date.parse(d.due_at) >= Date.now() && Date.parse(d.due_at) < Date.now() + 14 * 864e5).sort((a, b) => a.due_at.localeCompare(b.due_at));
    const slots = per.flatMap(p => p.slots.map(s => ({ ...s, cls: p.c })));
    const today = slots.filter(s => s.day === todayNum());
    const anns = per.flatMap(p => p.ann.map(a => ({ ...a, cls: p.c }))).sort((a, b) => (b.pinned - a.pinned) || b.created_at.localeCompare(a.created_at)).slice(0, 4);
    const hour = new Date().getHours();
    const greet = hour < 12 ? ["Good morning", "早上好"] : hour < 18 ? ["Good afternoon", "下午好"] : ["Good evening", "晚上好"];
    const dateStr = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    const nextOf = c => { const s = per.find(p => p.c.id === c.id).slots.slice().sort((a, b) => ((a.day - todayNum() + 7) % 7) - ((b.day - todayNum() + 7) % 7) || a.start_time.localeCompare(b.start_time))[0]; return s ? `${DAYS[s.day][0]} ${s.start_time} · ${s.room}` : "No lessons set"; };
    const week = Date.now() - 7 * 864e5;
    const kt = Math.floor(Math.random() * KEY_TERMS.length);
    const calMode = localStorage.getItem("biolawgy_cal") || "day";

    const stat = (n, label) => `<div class="stat-box"><div class="big-num">${n}</div><div class="small muted">${label}</div></div>`;
    const dash = teacher
      ? `${tileH("📊", "#5e5ce6", "Dashboard 概览")}
         <div class="stats">${stat(classes.length, "Classes 班级")}${stat(per.reduce((a, p) => a + p.studs.length, 0), "Students 学生")}${stat(slots.length, "Lessons / week 每周课时")}${stat(per.reduce((a, p) => a + p.res.filter(r => Date.parse(r.created_at) > week).length, 0), "New resources (7 days) 新资料")}</div>
         <table class="dash-t"><tr><th>Class</th><th>Students</th><th>Resources</th><th>Next lesson</th></tr>
         ${per.map(p => `<tr><td>${clsLink(p.c)}</td><td>${p.studs.length}</td><td>${p.res.length}</td><td class="small">${esc(nextOf(p.c))}</td></tr>`).join("")}</table>`
      : `${tileH("📊", "#5e5ce6", "Dashboard 概览")}
         <div class="stats">${stat(classes.length, "Classes 班级")}${stat(slots.length, "Lessons / week 每周课时")}${stat(per.reduce((a, p) => a + p.res.filter(r => Date.parse(r.created_at) > week).length, 0), "New resources (7 days) 新资料")}${stat(per.reduce((a, p) => a + p.ann.filter(x => Date.parse(x.created_at) > week).length, 0), "New announcements 新公告")}</div>`;


    $app.innerHTML = `<div class="space"><div class="world">
      <div class="home-head" style="left:0;top:-130px"><div class="hello">${esc(greet[0])}, ${esc(me.full_name)} <span class="zh">${greet[1]}</span></div>
        <div class="muted">${esc(dateStr)} · ${today.length} lesson(s) today</div></div>
        ${teacher ? "" : tile("kt", keyTermHTML(kt))}
        ${tile("cal", `<div id="cal">${calendarHTML(slots, calMode, dls)}</div>`)}
        ${tile("dash", dash)}
        ${tile("due", `${tileH("⏰", "#ff3b30", "Due soon 即将截止")}
          ${dueSoon.length ? dueSoon.map(d => `<div class="li"><span><b>${esc(d.title)}</b><br><span class="small">${clsLink(d.cls)} · ${esc(fmtDue(d.due_at))}</span></span>${dueLabel(d.due_at)}</div>`).join("") : `<p class="muted">Nothing due in the next 2 weeks. 两周内没有截止任务。</p>`}
          ${teacher ? `<p class="small muted" style="margin-top:.6rem">Add deadlines in a class → Deadlines tab. 在班级的“截止日期”中添加。</p>` : ""}`)}
        ${teacher ? "" : tile("ann", `${tileH("📣", "#ff9f0a", "Announcements 公告")}
          ${anns.length ? anns.map(a => `<div class="li"><a href="#/class/${esc(a.cls.id)}" style="color:inherit;text-decoration:none">${a.pinned ? "📌 " : ""}<b>${esc(a.title)}</b></a>${clsLink(a.cls)}</div>`).join("") : `<p class="muted">No announcements yet. 暂无公告。</p>`}`)}
        ${tile("classes", `<div class="tile-h"><span class="ic" style="background:#30d158">🧬</span>Classes 班级
            <button class="add-cls" id="add-cls" title="${teacher ? "Create a class 创建班级" : "Join a class 加入班级"}">＋</button></div>
          <div class="cls-fit">${classes.map(c => `<a class="cls-chip" href="#/class/${esc(c.id)}">${esc(c.name)}</a>`).join("") || `<p class="muted">No classes yet. 还没有班级。</p>`}</div>`)}
      </div>
      ${dockHTML([...(teacher ? [] : [["kt", "💡", "Term of the day"]]), ["cal", "📅", "Calendar"], ["dash", "📊", "Dashboard"], ["due", "⏰", "Due soon"], ...(teacher ? [] : [["ann", "📣", "Announcements"]]), ["classes", "🧬", "Classes"]])}</div>`;
    document.body.classList.add("in-space");
    bindSpace();
    const bindCal = () => document.querySelectorAll("[data-cal]").forEach(b => b.onclick = () => {
      localStorage.setItem("biolawgy_cal", b.dataset.cal); document.getElementById("cal").innerHTML = calendarHTML(slots, b.dataset.cal, dls); bindCal();
    });
    bindCal();
    document.getElementById("add-cls").onclick = async () => {
      try {
        if (teacher) { const n = (prompt("New class name 新班级名称:") || "").trim(); if (!n) return; const c = await API.createClass(n); toast("Class created. Code: " + c.code); location.hash = "#/class/" + c.id; }
        else { const k = (prompt("Class code 班级代码:") || "").trim(); if (!k) return; const c = await API.joinClass(k); toast("Joined " + c.name); location.hash = "#/class/" + c.id; }
      } catch (x) { toast(x.message); }
    };
    fitClasses();
  }

  // --------------------------------------------------------- class page
  const TABS = [
    ["announcements", "Announcements", "公告"],
    ["timetable", "Timetable", "课程表"],
    ["resources", "Resources", "学习资料"],
    ["deadlines", "Deadlines", "截止日期"],
    ["students", "Students", "学生", true],
    ["settings", "Settings", "设置", true]
  ];
  async function viewClass(id, tab, sub = "") {
    const c = await API.getClass(id);
    const teacher = isTeacherOf(c);
    if (!TABS.some(t => t[0] === tab && (!t[3] || teacher))) tab = "announcements";
    const slots = await API.listTimetable(c.id);
    const nx = slots.slice().sort((a, b) => ((a.day - todayNum() + 7) % 7) - ((b.day - todayNum() + 7) % 7) || a.start_time.localeCompare(b.start_time))[0];
    const nextLesson = nx ? `Next lesson 下一节课: ${DAYS[nx.day][0]} ${nx.start_time}–${nx.end_time} · ${nx.room}` : "No lessons in the timetable yet.";
    $app.innerHTML = `<div class="space" data-page="class"><div class="world">
      ${tile("c_hero", `<div class="class-hero drag-h">
        <div><a href="#/" class="small">← ${T("All classes", "所有班级")}</a>
          <h1>${esc(c.name)}</h1>
          <div class="muted">${esc(nextLesson)}</div></div>
        ${teacher ? `<div class="stat"><div class="kicker">Join code 班级代码</div><span class="code" style="font-size:1.3rem">${esc(c.code)}</span></div>` : ""}
      </div>`, "hero-tile")}
      ${tile("c_main", `<nav class="tabs drag-h">${TABS.filter(t => !t[3] || teacher).map(t =>
        `<a href="#/class/${esc(id)}/${t[0]}" class="${t[0] === tab ? "active" : ""}">${T(t[1], t[2])}</a>`).join("")}</nav>
      <section id="pane"></section>`, "main-tile")}
      </div>${dockHTML([["c_hero", "🧬", "Class"], ["c_main", "📚", "Content"]], true)}</div>`;
    document.body.classList.add("in-space");
    bindSpace();
    const pane = document.getElementById("pane");
    await ({ announcements: paneAnnouncements, timetable: paneTimetable, resources: paneResources, deadlines: paneDeadlines, students: paneStudents, settings: paneSettings })[tab](c, pane, teacher, sub);
  }
  const reload = () => route();

  async function paneAnnouncements(c, pane, teacher) {
    const list = await API.listAnnouncements(c.id);
    pane.innerHTML = `
      ${teacher ? `<details class="card"><summary>+ ${T("New announcement", "发布公告")}</summary>
        <form id="f-ann">
          <label>Title 标题</label><input name="title" required>
          <label>Message 内容</label><textarea name="body"></textarea>
          <label class="row" style="font-weight:normal"><input type="checkbox" name="pinned"> Pin to top 置顶</label>
          <div class="actions"><button type="submit">Post 发布</button></div><p class="error"></p>
        </form></details>` : ""}
      ${list.map(a => `<div class="card ann ${a.pinned ? "pinned" : ""}">
          <div class="spread"><div>${a.pinned ? `<span class="pin">📌 Pinned 置顶</span>` : ""}<h3>${esc(a.title)}</h3></div>
            ${teacher ? `<button class="danger" data-del="${esc(a.id)}">Delete</button>` : ""}</div>
          <p class="small muted">${fmtDate(a.created_at)}</p>
          ${a.body ? `<p class="body">${esc(a.body)}</p>` : ""}
        </div>`).join("") || `<p class="muted">No announcements yet. 暂无公告。</p>`}`;
    const f = document.getElementById("f-ann");
    if (f) onSubmit(f, async d => { await API.addAnnouncement(c.id, { title: d.title, body: d.body, pinned: !!d.pinned }); toast("Posted"); reload(); });
    pane.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
      if (!confirm("Delete this announcement?")) return;
      await API.deleteAnnouncement(c.id, b.dataset.del); reload();
    });
  }

  async function paneTimetable(c, pane, teacher) {
    const slots = await API.listTimetable(c.id);
    const t = todayNum();
    pane.innerHTML = `
      <div class="tt">${[1, 2, 3, 4, 5].map(d => `<div class="day ${d === t ? "today" : ""}">
          <h3>${DAYS[d][0]} <span class="zh">${DAYS[d][1]}</span></h3>
          ${slots.filter(s => s.day === d).sort((a, b) => a.start_time.localeCompare(b.start_time)).map(s => `
            <div class="slot"><b>${esc(s.start_time)}–${esc(s.end_time)}</b>${esc(s.room)}${s.note ? " · " + esc(s.note) : ""}
            ${teacher ? `<br><button class="danger" data-del="${esc(s.id)}">Remove</button>` : ""}</div>`).join("")}
        </div>`).join("")}</div>
      ${slots.some(s => s.day > 5) ? `<p class="small muted" style="margin-top:.5rem">Weekend lessons: ${slots.filter(s => s.day > 5).map(s => `${DAYS[s.day][0]} ${esc(s.start_time)}`).join(", ")}</p>` : ""}
      ${teacher ? `<details class="card" style="margin-top:1rem"><summary>+ ${T("Add a lesson", "添加课程")}</summary>
        <form id="f-slot" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));align-items:end">
          <div><label>Day 星期</label><select name="day">${[1, 2, 3, 4, 5, 6, 7].map(d => `<option value="${d}">${DAYS[d][0]} ${DAYS[d][1]}</option>`).join("")}</select></div>
          <div><label>Start 开始</label><input name="start_time" type="time" required></div>
          <div><label>End 结束</label><input name="end_time" type="time" required></div>
          <div><label>Room 教室</label><input name="room"></div>
          <div><label>Note 备注</label><input name="note" placeholder="e.g. Practical"></div>
          <div><button type="submit">Add 添加</button></div>
          <p class="error"></p>
        </form></details>` : ""}`;
    const f = document.getElementById("f-slot");
    if (f) onSubmit(f, async d => { await API.addSlot(c.id, { day: +d.day, start_time: d.start_time, end_time: d.end_time, room: d.room, note: d.note }); toast("Lesson added"); reload(); });
    pane.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => { await API.deleteSlot(c.id, b.dataset.del); reload(); });
  }

  // Resources: folders (like Finder) + files. Title = file name.
  const fileIcon = r => r.kind === "folder" ? "📁" : r.kind === "link" ? "🔗" : /\.pdf$/i.test(r.file_name || r.title) ? "📕" : /\.pptx?$/i.test(r.file_name || r.title) ? "📊" : /\.docx?$/i.test(r.file_name || r.title) ? "📘" : /\.(png|jpe?g|gif|webp)$/i.test(r.file_name || r.title) ? "🖼️" : /\.(mp4|mov|webm)$/i.test(r.file_name || r.title) ? "🎬" : "📄";
  // ---- Resources: a Finder-style file browser. Folders are paths like "Unit 4/Past papers" stored in topic. ----
  const kindOf = r => r.kind === "folder" ? "Folder" : r.kind === "link" ? "Link" : ((r.file_name || r.title).match(/\.(\w+)$/) || [, "File"])[1].toUpperCase() + (r.kind === "file" ? " file" : "");
  const parentOf = p => p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
  const baseOf = p => p.slice(p.lastIndexOf("/") + 1);
  const under = (p, root) => p === root || p.startsWith(root + "/");
  async function paneResources(c, pane, teacher, folder = "") {
    const all = await API.listResources(c.id);
    const others = teacher ? navClasses.filter(k => k.id !== c.id && isTeacherOf(k)) : [];
    const items = all.filter(r => r.kind !== "folder");
    // which of my other classes also have a folder (so a folder can live in one class or several)
    const otherRes = teacher ? Object.fromEntries(await Promise.all(others.map(async k => [k.id, await API.listResources(k.id)]))) : {};
    const hasPath = (rows, p) => rows.some(r => r.kind === "folder" ? under(r.title, p) : under(r.topic || "", p));
    const sharedWith = p => p ? others.filter(k => hasPath(otherRes[k.id] || [], p)) : [];
    const paths = new Set();
    const addPath = p => { while (p) { paths.add(p); p = parentOf(p); } };
    all.forEach(r => addPath(r.kind === "folder" ? r.title : (r.topic || "")));
    const kids = p => [...paths].filter(x => parentOf(x) === p).sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
    const countIn = p => items.filter(r => under(r.topic || "", p)).length;
    if (folder && !paths.has(folder)) folder = "";
    const base = `#/class/${esc(c.id)}/resources`;
    const href = p => p ? `${base}/${encodeURIComponent(p)}` : base;
    const go = p => { location.hash = href(p).replace(/&amp;/g, "&"); };
    let mode = localStorage.getItem("biolawgy_fview") || "list", q = "";
    const sel = new Set(); let anchor = null, cursor = null;   // multi-select like Finder
    const fdate = d => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

    const tree = (p, depth) => kids(p).map(k => `<a class="fd-node ${k === folder ? "on" : ""}" data-drop="${esc(k)}" href="${href(k)}" style="padding-left:${.6 + depth * .9}rem">
        <span class="tw">${kids(k).length ? (under(folder, k) ? "▾" : "▸") : ""}</span>📁 ${esc(baseOf(k))}</a>${under(folder, k) ? tree(k, depth + 1) : ""}`).join("");
    const crumbs = () => { const segs = folder ? folder.split("/") : []; return [`<a href="${base}" data-drop="">📚 All resources</a>`, ...segs.map((sg, i) => { const p = segs.slice(0, i + 1).join("/"); return `<a href="${href(p)}" data-drop="${esc(p)}">📁 ${esc(sg)}</a>`; })].join(`<span class="sep">›</span>`); };

    pane.innerHTML = `
      <div class="finder ${mode}">
        <div class="fd-tool">
          <div class="fd-nav"><button class="fd-b" id="fd-back" title="Back 后退">‹</button><button class="fd-b" id="fd-fwd" title="Forward 前进">›</button></div>
          <div class="fd-title">${folder ? esc(baseOf(folder)) : "All resources 全部资料"}</div>
          <div class="fd-seg"><button data-view="icons" title="Icons 图标">▦</button><button data-view="list" title="List 列表">☰</button></div>
          ${teacher ? `<button class="fd-b" id="fd-newf" title="New folder 新建文件夹 (⇧⌘N)">📁＋</button>
            <label class="fd-b" title="Upload files 上传文件">⬆<input type="file" multiple hidden id="fd-up"></label>
            <button class="fd-b" id="fd-link" title="Add a link 添加链接">🔗</button>
            <select id="res-target" title="Which classes get new files 发给哪些班级"><option value="one">${sharedWith(folder).length ? `Classes sharing this folder 共享班级 (${sharedWith(folder).length + 1})` : `${esc(c.name)} only 仅本班`}</option>${others.length ? `<option value="all">All my classes 所有班级 (${others.length + 1})</option>` : ""}</select>` : ""}
          <button class="fd-b fd-selbtn" id="fd-sel" title="Select several 多选">☑︎</button>
          <input class="fd-search" id="fd-q" placeholder="🔍 Search 搜索">
        </div>
        <div class="fd-body">
          <aside class="fd-side"><div class="fd-sh">Resources 资料</div>
            <a class="fd-node ${folder ? "" : "on"}" data-drop="" href="${base}">📚 All resources</a>${tree("", 1)}</aside>
          <div class="fd-main fd-list-wrap" id="fd-main" tabindex="0"></div>
        </div>
        <div class="fd-path"><span class="crumbs">${crumbs()}</span><span class="small muted" id="fd-count"></span></div>
        ${teacher ? `<div id="up-prog"></div><p class="error" id="res-err"></p>` : ""}
      </div>
      <div class="fd-menu" id="fd-menu" hidden></div>`;
    document.querySelectorAll("body > .fd-menu").forEach(m => m.remove());
    const main = document.getElementById("fd-main"), menu = document.getElementById("fd-menu");
    document.body.appendChild(menu);   // outside the zoomed canvas so it sits right under the mouse

    const entries = () => {
      if (q) return [...[...paths].filter(p => under(p, folder) && p !== folder && baseOf(p).toLowerCase().includes(q)).map(p => ({ folder: p })),
        ...items.filter(r => under(r.topic || "", folder) && r.title.toLowerCase().includes(q)).map(r => ({ r }))];
      return [...kids(folder).map(p => ({ folder: p })), ...items.filter(r => (r.topic || "") === folder).sort((x, y) => x.title.localeCompare(y.title, undefined, { numeric: true })).map(r => ({ r }))];
    };
    const fRow = p => { const fr = all.find(r => r.kind === "folder" && r.title === p); return { id: "f:" + p, icon: "📁", name: baseOf(p), kind: "Folder", date: fr ? fdate(fr.created_at) : "—", extra: `${countIn(p)} item(s)`, drop: p, where: q ? parentOf(p) : null, shared: sharedWith(p).length }; };
    const iRow = r => ({ id: r.id, icon: fileIcon(r), name: r.title, kind: kindOf(r), date: fdate(r.created_at), url: safeUrl(r.url), dl: r.url.startsWith("data:") ? (r.file_name || r.title) : "", where: q ? (r.topic || "") : null });
    let selecting = false;
    const paintSel = () => { main.querySelectorAll(".fd-item").forEach(x => x.classList.toggle("sel", sel.has(x.dataset.id))); const n = sel.size; document.getElementById("fd-count").textContent = n > 1 ? `${n} selected 已选` : `${main.querySelectorAll(".fd-item").length} item(s)`; };
    function draw() {
      const list = entries().map(e => e.folder !== undefined ? fRow(e.folder) : iRow(e.r));
      document.getElementById("fd-count").textContent = `${list.length} item(s)`;
      if (!list.length) { main.innerHTML = `<div class="fd-empty">${q ? "No matches. 没有结果。" : teacher ? "This folder is empty. Drop files here to upload. 文件夹是空的，把文件拖到这里上传。" : "This folder is empty. 文件夹是空的。"}</div>`; return; }
      const name = x => x.url ? `<a class="fd-name" href="${esc(x.url)}" target="_blank" rel="noopener" ${x.dl ? `download="${esc(x.dl)}"` : ""}>${esc(x.name)}</a>` : `<span class="fd-name">${esc(x.name)}</span>`;
      const where = x => x.where !== null ? `<div class="fd-where">in ${esc(x.where || "All resources")}</div>` : "";
      main.innerHTML = mode === "list"
        ? `<div class="fd-row fd-head"><span>Name 名称</span><span>Date added 日期</span><span>Kind 类型</span></div>` +
          list.map(x => `<div class="fd-row fd-item ${sel.has(x.id) ? "sel" : ""}" data-id="${esc(x.id)}" ${x.drop !== undefined ? `data-drop="${esc(x.drop)}"` : ""} ${teacher ? `draggable="true"` : ""}>
            <span class="fd-n"><span class="fd-ic">${x.icon}</span><span>${name(x)}${where(x)}</span></span><span class="fd-d">${x.date}</span><span class="fd-k">${x.shared ? `<span class="fd-shared" title="Also in ${x.shared} other class(es)">👥 ${x.shared + 1} classes</span> · ` : ""}${x.kind}${x.extra ? ` · ${x.extra}` : ""}</span></div>`).join("")
        : `<div class="fd-grid">` + list.map(x => `<div class="fd-cell fd-item ${sel.has(x.id) ? "sel" : ""}" data-id="${esc(x.id)}" ${x.drop !== undefined ? `data-drop="${esc(x.drop)}"` : ""} ${teacher ? `draggable="true"` : ""}>
            <div class="fd-big">${x.icon}${x.shared ? `<span class="fd-badge">👥</span>` : ""}</div>${name(x)}${where(x)}</div>`).join("") + `</div>`;
      bindItems();
    }
    const itemOf = id => id.startsWith("f:") ? { folder: id.slice(2) } : { r: items.find(r => r.id === id) };
    const open = id => { const it = itemOf(id); if (it.folder !== undefined) go(it.folder); else if (it.r) { const a = document.createElement("a"); a.href = safeUrl(it.r.url); a.target = "_blank"; a.rel = "noopener"; if (it.r.url.startsWith("data:")) a.download = it.r.file_name || it.r.title; document.body.appendChild(a); a.click(); a.remove(); } };
    const touch = matchMedia("(hover: none)").matches;
    function bindItems() {
      main.querySelectorAll(".fd-item").forEach(el => {
        el.onclick = e => {
          if (e.target.closest("a.fd-name") && !touch) e.preventDefault();
          if (touch && !selecting) { if (el.dataset.id.startsWith("f:")) open(el.dataset.id); return; }
          const id = el.dataset.id, ids = [...main.querySelectorAll(".fd-item")].map(x => x.dataset.id);
          if (e.shiftKey && anchor && ids.includes(anchor)) { const [a, b] = [ids.indexOf(anchor), ids.indexOf(id)].sort((x, y) => x - y); if (!(e.metaKey || e.ctrlKey)) sel.clear(); ids.slice(a, b + 1).forEach(x => sel.add(x)); }
          else if (e.metaKey || e.ctrlKey || (touch && selecting)) { sel.has(id) ? sel.delete(id) : sel.add(id); anchor = id; }
          else { sel.clear(); sel.add(id); anchor = id; }
          cursor = id; paintSel(); main.focus();
        };
        el.ondblclick = e => { e.preventDefault(); open(el.dataset.id); };
        el.oncontextmenu = e => { e.preventDefault(); if (!sel.has(el.dataset.id)) { sel.clear(); sel.add(el.dataset.id); anchor = el.dataset.id; paintSel(); } showMenu(e, el.dataset.id); };
      });
      if (teacher) bindDrag();
    }

    // ---- teacher actions ----
    const err = document.getElementById("res-err");
    const fail = x => { if (err) err.textContent = x.message; else toast(x.message); };
    const folderRows = p => all.filter(r => r.kind === "folder" && under(r.title, p));
    // Changes to a shared folder apply in every class that has it (matched by folder path, or by file name + folder + link).
    const rowsOf = k => k === c.id ? all : (otherRes[k] || []);
    const classesWith = p => [c.id, ...sharedWith(p).map(k => k.id)];
    const twins = r => classesWith(r.topic || "").map(k => [k, rowsOf(k).find(x => x.kind === r.kind && x.title === r.title && (x.topic || "") === (r.topic || "") && x.url === r.url)]).filter(([, x]) => x);
    async function movePath(p, np) {   // move or rename a folder and everything inside it
      if (np === p) return; if (under(np, p)) throw new Error("A folder cannot go inside itself. 不能放进自己里面。");
      if (paths.has(np)) throw new Error("A folder with that name is already there. 已有同名文件夹。");
      const rep = x => np + x.slice(p.length);
      for (const k of classesWith(p)) {
        const rows = rowsOf(k);
        const hadRow = rows.some(r => r.kind === "folder" && r.title === p);
        const fr = rows.filter(r => r.kind === "folder" && under(r.title, p)).map(r => [r.id, rep(r.title)]);
        const ir = rows.filter(r => r.kind !== "folder" && under(r.topic || "", p)).map(r => [r.id, rep(r.topic)]);
        for (const [id, t] of fr) await API.renameResource(k, id, t);
        if (!hadRow) await API.addFolder(k, np);
        for (const [id, t] of ir) await API.moveResource(k, id, t);
      }
    }
    async function moveTo(id, dest) {
      const it = itemOf(id);
      if (it.folder !== undefined) return movePath(it.folder, (dest ? dest + "/" : "") + baseOf(it.folder));
      if (!it.r || (it.r.topic || "") === dest) return;
      const tw = twins(it.r);
      for (const [k, x] of tw) await API.moveResource(k, x.id, dest);
      const missing = sharedWith(dest).filter(k => !tw.some(([kk]) => kk === k.id));   // moved into a shared folder: add it there too
      for (const k of missing) await API.copyResources(k.id, [{ ...it.r, topic: dest }]);
    }
    async function del(ids) {
      ids = [].concat(ids).filter(Boolean); if (!ids.length) return;
      const its = ids.map(itemOf).filter(it => it.folder !== undefined || it.r);
      const folders = its.filter(it => it.folder !== undefined), files = its.filter(it => it.r);
      const fileN = files.length + folders.reduce((n, it) => n + countIn(it.folder), 0);
      const sh = Math.max(0, ...folders.map(it => sharedWith(it.folder).length), ...files.map(it => twins(it.r).length - 1));
      const what = its.length === 1 ? `"${folders.length ? baseOf(folders[0].folder) : files[0].r.title}"` : `${its.length} items`;
      if (!confirm(`Delete ${what}${folders.length && fileN ? ` (${fileN} file(s) inside)` : ""}${sh ? " from every class that shares it" : ""}? This cannot be undone.\n删除？无法恢复。`)) return;
      for (const it of folders) {
        for (const k of classesWith(it.folder)) for (const r of rowsOf(k).filter(r => r.kind === "folder" ? under(r.title, it.folder) : under(r.topic || "", it.folder))) await API.deleteResource(k, r.id);
        if (under(folder, it.folder)) folder = parentOf(it.folder);
      }
      for (const it of files) for (const [k, x] of twins(it.r)) await API.deleteResource(k, x.id);
      sel.clear(); toast("Deleted 已删除"); go(folder); reload();
    }
    async function rename(id) {
      const it = itemOf(id), old = it.folder !== undefined ? baseOf(it.folder) : it.r.title;
      const n = (prompt("New name 新名称:", old) || "").trim(); if (!n || n === old) return;
      if (it.folder !== undefined) { if (n.includes("/")) return fail(new Error("Folder names cannot contain / 名称不能含 /")); await movePath(it.folder, (parentOf(it.folder) ? parentOf(it.folder) + "/" : "") + n); }
      else for (const [k, x] of twins(it.r)) await API.renameResource(k, x.id, n);
      toast("Renamed 已重命名"); reload();
    }
    async function newFolder() {
      const n = (prompt("New folder name 新文件夹名称:", "untitled folder") || "").trim(); if (!n) return;
      if (n.includes("/")) return fail(new Error("Folder names cannot contain / 名称不能含 /"));
      const p = (folder ? folder + "/" : "") + n; if (paths.has(p)) return fail(new Error("That folder already exists. 文件夹已存在。"));
      await API.addFolder(c.id, p); for (const k of also()) await API.addFolder(k, p); toast("Folder created 已创建"); reload();
    }
    const also = () => { const t = document.getElementById("res-target"); return t && t.value === "all" ? others.map(o => o.id) : sharedWith(folder).map(o => o.id); };
    async function upload(files, dest) {   // one combined progress bar for the whole batch, weighted by file size
      const box = document.getElementById("up-prog"); if (err) err.textContent = "";
      const total = files.reduce((n, f) => n + (f.size || 1), 0); let doneBytes = 0;
      box.innerHTML = `<div class="up-row"><span class="up-n" id="up-n"></span><span class="up-bar"><i id="upb"></i></span><span class="up-p small" id="upp">0%</span></div>`;
      const show = (i, frac) => { const p = Math.round((doneBytes + frac * (files[i].size || 1)) / total * 100);
        document.getElementById("upb").style.width = p + "%"; document.getElementById("upp").textContent = p + "%";
        document.getElementById("up-n").textContent = files.length > 1 ? `Uploading ${i + 1} of ${files.length} 上传中` : `Uploading ${files[i].name}`; };
      try {
        for (const [i, f] of files.entries()) {
          show(i, 0); await API.addResource(c.id, { title: f.name, topic: dest, file: f, onProgress: p => show(i, p), also: also() });
          doneBytes += f.size || 1; show(i, 0);
        }
        document.getElementById("up-n").textContent = `✓ ${files.length} file(s) uploaded 已上传`;
        toast("Uploaded 已上传"); setTimeout(reload, 600);
      } catch (x) { fail(x); }
    }
    async function addLink() {
      const url = (prompt("Paste a link 粘贴链接 (https://…)") || "").trim(); if (!url) return;
      if (!/^https?:\/\//i.test(url)) return fail(new Error("Links must start with https:// 链接需以 https:// 开头"));
      let name = url; try { const u = new URL(url); name = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() || u.hostname); } catch {}
      const a = also(); await API.addResource(c.id, { title: name, topic: folder, url, also: a }); toast(a.length ? `Link added to ${a.length + 1} classes` : "Link added 已添加"); reload();
    }
    let dragIds = null;   // kept in JS (not only dataTransfer) so dragging also works in Safari
    function bindDrag() {
      pane.querySelectorAll(".fd-item[draggable]").forEach(el => {
        el.ondragstart = e => {
          if (!sel.has(el.dataset.id)) { sel.clear(); sel.add(el.dataset.id); paintSel(); }
          const ids = [...sel]; dragIds = ids; e.dataTransfer.setData("text/plain", ids.join(",")); e.dataTransfer.effectAllowed = "move";
          main.querySelectorAll(".fd-item.sel").forEach(x => x.classList.add("dragging"));
          if (ids.length > 1 && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) { const g = document.createElement("div"); g.className = "fd-ghost"; g.textContent = `${ids.length} items 项`; document.body.appendChild(g); e.dataTransfer.setDragImage(g, 20, 20); setTimeout(() => g.remove(), 0); }
        };
        el.ondragend = () => setTimeout(() => { dragIds = null; }, 50) && main.querySelectorAll(".dragging").forEach(x => x.classList.remove("dragging"));
      });
      pane.querySelectorAll("[data-drop]").forEach(t => {
        const dest = t.dataset.drop;
        t.ondragover = e => { e.preventDefault(); e.stopPropagation(); t.classList.add("drop-on"); };
        t.ondragleave = () => t.classList.remove("drop-on");
        t.ondrop = async e => {
          e.preventDefault(); e.stopPropagation(); t.classList.remove("drop-on");
          const id = dragIds ? JSON.stringify(dragIds) : "";
          try {
            if (id) {
              const ids = (id.startsWith("[") ? JSON.parse(id) : [id]).filter(x => x !== "f:" + dest); if (!ids.length) return;
              for (const x of ids) await moveTo(x, dest);
              sel.clear(); toast(`Moved ${ids.length > 1 ? ids.length + " items " : ""}to ${dest ? baseOf(dest) : "All resources"} 已移动`); reload();
            }
            else if (e.dataTransfer.files.length) upload([...e.dataTransfer.files], dest);
          } catch (x) { fail(x); }
        };
      });
    }
    function share(p) {
      const have = new Set(sharedWith(p).map(k => k.id));
      const dlg = document.createElement("div"); dlg.className = "fd-dlg";
      dlg.innerHTML = `<div class="fd-dlg-box"><h3>📁 ${esc(baseOf(p))}</h3><p class="small muted">Tick the classes that should have this folder and everything inside it. 勾选要共享此文件夹的班级。</p>
        <label class="fd-chk"><input type="checkbox" checked disabled> ${esc(c.name)} <span class="small muted">(this class 本班)</span></label>
        ${others.map(k => `<label class="fd-chk"><input type="checkbox" value="${esc(k.id)}" ${have.has(k.id) ? "checked" : ""}> ${esc(k.name)}</label>`).join("")}
        <p class="small muted">Unticking a class removes the folder from that class only. 取消勾选只会从该班级移除。</p>
        <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancel 取消</button><button data-ok>Save 保存</button></div></div>`;
      document.body.appendChild(dlg);
      dlg.querySelector("[data-x]").onclick = () => dlg.remove();
      dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };
      dlg.querySelector("[data-ok]").onclick = async () => {
        const want = new Set([...dlg.querySelectorAll("input[value]:checked")].map(i => i.value));
        const rows = [...(all.some(r => r.kind === "folder" && r.title === p) ? [] : [{ kind: "folder", title: p, topic: "" }]), ...folderRows(p), ...items.filter(r => under(r.topic || "", p))];
        dlg.querySelector("[data-ok]").disabled = true;
        try {
          for (const k of others) {
            if (want.has(k.id) && !have.has(k.id)) await API.copyResources(k.id, rows);
            if (!want.has(k.id) && have.has(k.id)) for (const r of (otherRes[k.id] || []).filter(r => r.kind === "folder" ? under(r.title, p) : under(r.topic || "", p))) await API.deleteResource(k.id, r.id);
          }
          dlg.remove(); toast(`Shared with ${want.size + 1} class(es) 已共享`); reload();
        } catch (x) { dlg.remove(); fail(x); }
      };
    }
    function showMenu(e, id) {
      const opts = id ? [...(sel.size > 1 ? [] : [["Open 打开", () => open(id)]]), ...(teacher ? [...(sel.size > 1 ? [] : [["Rename 重命名", () => rename(id)], ...(id.startsWith("f:") && others.length ? [["Share with classes… 共享到班级", () => share(id.slice(2))]] : [])]), [sel.size > 1 ? `Delete ${sel.size} items 删除` : "Delete 删除", () => del([...sel]), "danger"]] : [])]
        : teacher ? [["New folder 新建文件夹", newFolder], ["Upload files 上传文件", () => document.getElementById("fd-up").click()], ["Add link 添加链接", addLink]] : [];
      if (!opts.length) return;
      menu.innerHTML = opts.map((o, i) => `<button data-i="${i}" class="${o[2] || ""}">${o[0]}</button>`).join("");
      menu.hidden = false; menu.style.left = Math.min(e.clientX, innerWidth - 200) + "px"; menu.style.top = Math.min(e.clientY, innerHeight - 160) + "px";
      menu.querySelectorAll("button").forEach(b => b.onclick = async () => { menu.hidden = true; try { await opts[+b.dataset.i][1](); } catch (x) { fail(x); } });
    }
    document.addEventListener("pointerdown", ev => { if (!menu.contains(ev.target)) menu.hidden = true; }, { capture: true });

    // ---- wire up ----
    draw();
    document.getElementById("fd-back").onclick = () => history.back();
    document.getElementById("fd-fwd").onclick = () => history.forward();
    pane.querySelectorAll("[data-view]").forEach(b => { b.classList.toggle("on", b.dataset.view === mode); b.onclick = () => { mode = b.dataset.view; localStorage.setItem("biolawgy_fview", mode); pane.querySelector(".finder").className = "finder " + mode; pane.querySelectorAll("[data-view]").forEach(x => x.classList.toggle("on", x === b)); draw(); }; });
    document.getElementById("fd-sel").onclick = e => { selecting = !selecting; e.currentTarget.classList.toggle("on", selecting); if (!selecting) { sel.clear(); paintSel(); } };
    document.getElementById("fd-q").addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); draw(); });
    // drag a box on empty space to select several (like Finder)
    main.addEventListener("pointerdown", e => {
      if (e.button !== 0 || e.target.closest(".fd-item, .fd-head") || e.pointerType === "touch") return;
      const r0 = main.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, add = e.metaKey || e.ctrlKey || e.shiftKey, before = new Set(sel);
      if (!add) sel.clear();
      const box = document.createElement("div"); box.className = "fd-marquee"; document.body.appendChild(box);
      const mv = ev => {
        const x0 = Math.min(sx, ev.clientX), y0 = Math.min(sy, ev.clientY), x1 = Math.max(sx, ev.clientX), y1 = Math.max(sy, ev.clientY);
        Object.assign(box.style, { left: x0 + "px", top: y0 + "px", width: x1 - x0 + "px", height: y1 - y0 + "px" });
        sel.clear(); if (add) before.forEach(x => sel.add(x));
        main.querySelectorAll(".fd-item").forEach(it => { const b = it.getBoundingClientRect(); if (b.right > x0 && b.left < x1 && b.bottom > y0 && b.top < y1) sel.add(it.dataset.id); });
        paintSel();
      };
      const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); box.remove(); paintSel(); main.focus(); };
      addEventListener("pointermove", mv); addEventListener("pointerup", up); paintSel();
    });
    main.addEventListener("contextmenu", e => { if (e.target.closest(".fd-item")) return; e.preventDefault(); showMenu(e, null); });
    main.addEventListener("keydown", e => {
      if (e.key === "Enter" && sel.size === 1) { e.preventDefault(); open([...sel][0]); }
      // arrow keys like Finder: ↑↓ move, Shift extends, ⌘↓ opens, ⌘↑ goes up a folder
      if (e.key === "ArrowUp" && e.metaKey) { e.preventDefault(); if (folder) go(parentOf(folder)); return; }
      if (e.key === "ArrowDown" && e.metaKey) { e.preventDefault(); if (sel.size === 1) open([...sel][0]); return; }
      const step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: mode === "icons" ? 1 : 0, ArrowLeft: mode === "icons" ? -1 : 0 }[e.key];
      if (step !== undefined) {
        e.preventDefault(); if (!step) return;
        const els = [...main.querySelectorAll(".fd-item")], ids = els.map(x => x.dataset.id); if (!ids.length) return;
        let per = 1;
        if (mode === "icons" && (e.key === "ArrowDown" || e.key === "ArrowUp")) { const top0 = els[0].offsetTop; per = Math.max(1, els.filter(x => x.offsetTop === top0).length); }
        const cur = cursor && ids.includes(cursor) ? ids.indexOf(cursor) : (step > 0 ? -1 : ids.length);
        const ni = Math.max(0, Math.min(ids.length - 1, cur + step * per)); cursor = ids[ni];
        if (e.shiftKey) { if (!anchor || !ids.includes(anchor)) anchor = ids[Math.max(0, cur)] || cursor; const [a, b] = [ids.indexOf(anchor), ni].sort((x, y) => x - y); sel.clear(); ids.slice(a, b + 1).forEach(x => sel.add(x)); }
        else { sel.clear(); sel.add(cursor); anchor = cursor; }
        paintSel(); els[ni].scrollIntoView({ block: "nearest" });
      }
      if (e.key.toLowerCase() === "a" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); main.querySelectorAll(".fd-item").forEach(x => sel.add(x.dataset.id)); paintSel(); }
      if (e.key === "Escape") { sel.clear(); paintSel(); }
      if (teacher && sel.size && (e.key === "Delete" || (e.key === "Backspace" && (e.metaKey || e.ctrlKey)))) { e.preventDefault(); del([...sel]).catch(fail); }
    });
    if (!teacher) return;
    main.dataset.drop = folder;   // drop files from your Mac onto empty space = upload here
    bindDrag();
    document.getElementById("fd-newf").onclick = () => newFolder().catch(fail);
    document.getElementById("fd-link").onclick = () => addLink().catch(fail);
    const up = document.getElementById("fd-up"); up.onchange = () => { const f = [...up.files]; if (f.length) upload(f, folder); };
    pane.addEventListener("keydown", e => { if (e.key.toLowerCase() === "n" && e.shiftKey && (e.metaKey || e.ctrlKey)) { e.preventDefault(); newFolder().catch(fail); } });
  }

  const fmtDue = iso => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  function dueLabel(iso) {
    const days = Math.ceil((Date.parse(iso) - Date.now()) / 864e5);
    if (Date.parse(iso) < Date.now()) return `<span class="due-tag past">Past 已过期</span>`;
    if (days <= 1) return `<span class="due-tag soon">Due within 24h 一天内</span>`;
    if (days <= 3) return `<span class="due-tag soon">In ${days} days ${days}天后</span>`;
    return `<span class="due-tag">In ${days} days ${days}天后</span>`;
  }
  async function paneDeadlines(c, pane, teacher) {
    const list = await API.listDeadlines(c.id);
    const up = list.filter(d => Date.parse(d.due_at) >= Date.now()), past = list.filter(d => Date.parse(d.due_at) < Date.now()).reverse();
    const row = d => `<div class="card dl ${Date.parse(d.due_at) < Date.now() ? "past" : ""}">
        <div class="spread"><div><h3>${esc(d.title)}</h3><div class="small muted">Due 截止: <b>${esc(fmtDue(d.due_at))}</b></div></div>
          <div class="row">${dueLabel(d.due_at)}${teacher ? `<button class="danger" data-del="${esc(d.id)}">Delete</button>` : ""}</div></div>
        ${d.details ? `<p class="body" style="white-space:pre-wrap;margin:.5rem 0 0">${esc(d.details)}</p>` : ""}</div>`;
    const def = new Date(Date.now() + 7 * 864e5); def.setHours(23, 59, 0, 0);
    const local = new Date(def - def.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    pane.innerHTML = `
      ${teacher ? `<details class="card" open><summary>+ ${T("Add a deadline", "添加截止日期")}</summary>
        <form id="f-dl">
          <label>Task 任务</label><input name="title" required placeholder="e.g. Unit 4 past-paper worksheet">
          <label>Due date and time 截止时间</label><input name="due" type="datetime-local" required value="${local}">
          <label>Details 说明 (optional)</label><textarea name="details" placeholder="What to do, how to hand in"></textarea>
          <div class="actions"><button type="submit">Add 添加</button></div><p class="error"></p>
        </form></details>` : ""}
      ${up.map(row).join("") || `<p class="muted">No upcoming deadlines. 暂无截止任务。</p>`}
      ${past.length ? `<details class="card"><summary>Past deadlines 已过期 (${past.length})</summary>${past.map(row).join("")}</details>` : ""}`;
    const f = document.getElementById("f-dl");
    if (f) onSubmit(f, async d => { await API.addDeadline(c.id, { title: d.title, details: d.details, due_at: new Date(d.due).toISOString() }); toast("Deadline added 已添加"); reload(); });
    pane.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => { if (!confirm("Delete this deadline?")) return; await API.deleteDeadline(c.id, b.dataset.del); reload(); });
  }

  async function paneStudents(c, pane) {
    const list = await API.listStudents(c.id);
    pane.innerHTML = `<div class="card">
      <p>Students join with code <span class="code">${esc(c.code)}</span>. ${list.length} student(s).</p>
      ${list.length ? `<table><tr><th>Name 姓名</th><th>Student ID 学号</th><th></th></tr>
        ${list.sort((a, b) => a.full_name.localeCompare(b.full_name)).map(s => `<tr><td>${esc(s.full_name)}</td><td>${esc(s.login)}</td>
          <td style="text-align:right"><button class="danger" data-del="${esc(s.id)}">Remove</button></td></tr>`).join("")}</table>` : `<p class="muted">No students yet.</p>`}
    </div>`;
    pane.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
      if (!confirm("Remove this student from the class?")) return;
      await API.removeStudent(c.id, b.dataset.del); reload();
    });
  }

  async function paneSettings(c, pane) {
    pane.innerHTML = `
      <div class="card"><h2>Rename class 修改班级名称</h2>
        <form id="f-ren" class="row"><input name="name" value="${esc(c.name)}" required style="flex:1"><button type="submit">Save 保存</button><p class="error"></p></form></div>
      <div class="card"><h2>Delete class 删除班级</h2>
        <p class="muted">This deletes all announcements, timetable and resources for this class. It cannot be undone.</p>
        <button class="danger" id="del-class">Delete this class</button></div>`;
    onSubmit(document.getElementById("f-ren"), async d => { await API.renameClass(c.id, d.name.trim()); toast("Saved"); reload(); });
    document.getElementById("del-class").onclick = async () => {
      if (prompt(`Type the class name to delete it:\n${c.name}`) !== c.name) return;
      await API.deleteClass(c.id); location.hash = "#/";
    };
  }

  BG.apply();
  document.getElementById("bg-next").onclick = () => BG.next();
  API.init().then(route);
})();
