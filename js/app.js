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
  async function route() {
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
  const DEFAULT_C = { c_hero: [0, 0, 900, 150], c_main: [0, 170, 900, 640] };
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
  async function paneResources(c, pane, teacher, folder = "") {
    const all = await API.listResources(c.id);
    const others = teacher ? navClasses.filter(k => k.id !== c.id && isTeacherOf(k)) : [];
    const folders = [...new Set([...all.filter(r => r.kind === "folder").map(r => r.title), ...all.filter(r => r.kind !== "folder" && r.topic).map(r => r.topic)])]
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const here = all.filter(r => r.kind !== "folder" && (r.topic || "") === folder).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
    const base = `#/class/${esc(c.id)}/resources`;
    const count = f => all.filter(r => r.kind !== "folder" && r.topic === f).length;
    const draw = q => {
      q = (q || "").toLowerCase();
      const fl = folder ? [] : folders.filter(f => !q || f.toLowerCase().includes(q));
      const fi = q ? all.filter(r => r.kind !== "folder" && r.title.toLowerCase().includes(q) && (folder ? r.topic === folder : true)) : here;
      document.getElementById("res-list").innerHTML = `
        ${fl.length ? `<div class="fold-grid">${fl.map(f => `<a class="fold" data-drop="${esc(f)}" href="${base}/${encodeURIComponent(f)}"><span class="fold-ic">📁</span><span class="fold-n">${esc(f)}</span><span class="small muted">${count(f)} item(s)</span></a>`).join("")}</div>` : ""}
        ${fi.length ? `<div class="card">${fi.map(r => `<div class="res" ${teacher ? `draggable="true" data-id="${esc(r.id)}"` : ""}>
            <a href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener" ${r.url.startsWith("data:") ? `download="${esc(r.file_name || r.title)}"` : ""}><span class="icon">${fileIcon(r)}</span>${esc(r.title)}</a>
            <span class="row">${q && !folder && r.topic ? `<span class="tag">${esc(r.topic)}</span>` : ""}<span class="small muted">${new Date(r.created_at).toLocaleDateString()}</span>
            ${teacher ? `<button class="danger" data-del="${esc(r.id)}">Delete</button>` : ""}</span></div>`).join("")}</div>`
          : (!fl.length ? `<p class="muted">${folder ? "This folder is empty. 文件夹是空的。" : "No resources yet. 还没有资料。"}</p>` : "")}`;
      if (teacher) bindDrag();
      document.querySelectorAll("#res-list [data-del]").forEach(b => b.onclick = async () => {
        if (!confirm("Delete this file?")) return; await API.deleteResource(c.id, b.dataset.del); reload();
      });
    };
    pane.innerHTML = `
      <div class="res-bar">
        <div class="crumbs"><a href="${base}" data-drop="">📚 All resources 全部资料</a>${folder ? ` <span class="muted">›</span> <b>📁 ${esc(folder)}</b>` : ""}</div>
        <input class="search" id="res-q" placeholder="Search 搜索…">
      </div>
      ${teacher ? `<div class="card res-tools">
        <form id="f-up" class="row"><label class="btn" style="margin:0">⬆ Upload files 上传文件<input type="file" name="file" multiple hidden></label>
          <span class="small muted">to ${folder ? "📁 " + esc(folder) : "All resources"} in</span>
          <select id="res-target" title="Which classes get this resource 发给哪些班级">
            <option value="one">${esc(c.name)} only 仅本班</option>
            ${others.length ? `<option value="all">All my classes 所有班级 (${others.length + 1})</option>` : ""}
          </select></form>
        <form id="f-link" class="row"><input name="url" type="url" placeholder="…or paste a link 粘贴链接 https://" required style="flex:1;min-width:200px"><button type="submit" class="ghost">Add link 添加</button></form>
        ${folder
          ? `<button class="danger" id="del-folder">Delete folder 删除文件夹</button>`
          : `<form id="f-folder" class="row"><input name="name" required placeholder="New folder name 新文件夹" style="flex:1;min-width:200px"><button type="submit" class="ghost">📁 New folder 新建</button></form>`}
        <div id="up-prog"></div>
        <p class="small muted" style="margin:.3rem 0 0">Tip: drag files onto a folder to move them, or drop files from your computer here. 拖动文件到文件夹。</p>
        <p class="error" id="res-err"></p></div>` : ""}
      <div id="res-list"></div>`;
    function bindDrag() {
      pane.querySelectorAll(".res[draggable]").forEach(el => {
        el.ondragstart = e => { e.dataTransfer.setData("text/res-id", el.dataset.id); e.dataTransfer.effectAllowed = "move"; el.classList.add("dragging"); };
        el.ondragend = () => el.classList.remove("dragging");
      });
      pane.querySelectorAll("[data-drop]").forEach(t => {
        const dest = t.dataset.drop;
        t.ondragover = e => { if (dest === folder && !e.dataTransfer.types.includes("Files")) return; e.preventDefault(); e.stopPropagation(); t.classList.add("drop-on"); };
        t.ondragleave = () => t.classList.remove("drop-on");
        t.ondrop = async e => {
          e.preventDefault(); e.stopPropagation(); t.classList.remove("drop-on");
          const id = e.dataTransfer.getData("text/res-id");
          if (id) { await API.moveResource(c.id, id, dest); toast(`Moved to ${dest || "All resources"} 已移动`); reload(); }
          else if (e.dataTransfer.files.length) upload([...e.dataTransfer.files], dest);
        };
      });
    }
    const also = () => document.getElementById("res-target").value === "all" ? others.map(o => o.id) : [];
    async function upload(files, dest) {
      const box = document.getElementById("up-prog"); err.textContent = "";
      box.innerHTML = files.map((f, i) => `<div class="up-row"><span class="up-n">${esc(f.name)}</span><span class="up-bar"><i id="upb${i}"></i></span><span class="up-p small" id="upp${i}">waiting 等待</span></div>`).join("");
      try {
        for (const [i, f] of files.entries()) {
          const set = p => { document.getElementById("upb" + i).style.width = Math.round(p * 100) + "%"; document.getElementById("upp" + i).textContent = Math.round(p * 100) + "%"; };
          set(0);
          await API.addResource(c.id, { title: f.name, topic: dest, file: f, onProgress: set, also: also() });
          set(1); document.getElementById("upp" + i).textContent = "✓ done 完成";
        }
        toast("Uploaded 已上传"); setTimeout(reload, 600);
      } catch (x) { err.textContent = x.message; }
    }
    draw("");
    document.getElementById("res-q").addEventListener("input", e => draw(e.target.value));
    if (!teacher) return;
    const err = document.getElementById("res-err");
    const up = document.querySelector("#f-up input");
    up.onchange = () => { const files = [...up.files]; if (files.length) upload(files, folder); };
    pane.ondragover = e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); pane.classList.add("drop-zone"); } };
    pane.ondragleave = e => { if (!pane.contains(e.relatedTarget)) pane.classList.remove("drop-zone"); };
    pane.ondrop = e => { pane.classList.remove("drop-zone"); if (e.dataTransfer.files.length) { e.preventDefault(); upload([...e.dataTransfer.files], folder); } };
    onSubmit(document.getElementById("f-link"), async d => {
      let name = d.url; try { const u = new URL(d.url); name = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() || u.hostname); } catch {}
      const a = also(); await API.addResource(c.id, { title: name, topic: folder, url: d.url, also: a }); toast(a.length ? `Link added to ${a.length + 1} classes 已添加到所有班级` : "Link added"); reload();
    });
    const ff = document.getElementById("f-folder");
    if (ff) onSubmit(ff, async d => { const n = d.name.trim(); if (folders.includes(n)) throw new Error("That folder already exists."); await API.addFolder(c.id, n); toast("Folder created 已创建"); location.hash = `#/class/${c.id}/resources/${encodeURIComponent(n)}`; });
    const df = document.getElementById("del-folder");
    if (df) df.onclick = async () => {
      const inside = all.filter(r => r.topic === folder || (r.kind === "folder" && r.title === folder));
      if (!confirm(`Delete folder "${folder}" and its ${inside.filter(r => r.kind !== "folder").length} file(s)? This cannot be undone.`)) return;
      for (const r of inside) await API.deleteResource(c.id, r.id);
      location.hash = `#/class/${c.id}/resources`;
    };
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
