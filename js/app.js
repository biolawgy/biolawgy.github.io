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
      me = await API.currentUser();
      navClasses = me ? await API.listClasses() : [];
      renderShell();
      if (!me) return viewAuth();
      const parts = location.hash.replace(/^#\/?/, "").split("/");
      if (parts[0] === "class" && parts[1]) return await viewClass(parts[1], parts[2] || "announcements");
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
        <div class="feat"><span>🗓️ Timetable 课程表</span><span>📚 Resources 资料</span><span>📣 Announcements 公告</span><span>🔤 Key terms 关键词</span></div>
      </div>
      <div class="auth card">
        <h2 style="font-size:1.5rem">${T("Welcome", "欢迎")}</h2>
        <div class="tabs">
          <a href="javascript:void 0" data-tab="login" class="${tab === "login" ? "active" : ""}">${T("Log in", "登录")}</a>
          <a href="javascript:void 0" data-tab="signup" class="${tab === "signup" ? "active" : ""}">${T("New student", "学生注册")}</a>
        </div>
        ${tab === "login" ? `
        <form id="f-login">
          <label>${T("Username or email", "用户名或邮箱")}</label><input name="login" required autocomplete="username" placeholder="e.g. tom.wang">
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
  // Grid: 12 columns wide, height in 8px steps (fine, free resizing). Sizes are [columns, rows].
  const ROW = 8, GAP = 16;
  const DEFAULT_SIZE = { kt: [8, 26], cal: [4, 54], ann: [8, 24], dash: [8, 28], classes: [4, 28], new: [4, 24], due: [4, 26] };
  const sizeKey = () => "biolawgy_tiles3_" + (me ? me.id : "");
  const loadSizes = () => { try { return JSON.parse(localStorage.getItem(sizeKey())) || {}; } catch { return {}; } };
  function tile(id, inner, extraClass = "") {
    const [w, h] = loadSizes()[id] || DEFAULT_SIZE[id] || [4, 22];
    return `<div class="card tile ${extraClass}" data-tile="${esc(id)}" style="grid-column:span ${w};grid-row:span ${h}">${inner}
      <span class="grip" title="Drag to resize 拖动改变大小"></span></div>`;
  }
  function bindResize() {
    const grid = $app.querySelector(".bento"); if (!grid) return;
    $app.querySelectorAll(".tile .grip").forEach(g => g.addEventListener("pointerdown", e => {
      e.preventDefault(); g.setPointerCapture(e.pointerId);
      const t = g.closest(".tile"), gs = getComputedStyle(grid);
      const cols = gs.gridTemplateColumns.split(" ").length, gap = parseFloat(gs.columnGap) || GAP;
      const colW = (grid.clientWidth - gap * (cols - 1)) / cols;
      const r0 = t.getBoundingClientRect(); t.classList.add("resizing");
      let w = 4, h = 22;
      const move = ev => {
        w = Math.max(2, Math.min(cols, Math.round((ev.clientX - r0.left + gap) / (colW + gap))));
        h = Math.max(12, Math.min(150, Math.round((ev.clientY - r0.top + GAP) / ROW)));
        t.style.gridColumn = `span ${w}`; t.style.gridRow = `span ${h}`;
      };
      const up = () => {
        g.removeEventListener("pointermove", move); g.removeEventListener("pointerup", up); t.classList.remove("resizing");
        const all = loadSizes(); all[t.dataset.tile] = [w, h]; localStorage.setItem(sizeKey(), JSON.stringify(all)); toast("Size saved 已保存");
      };
      g.addEventListener("pointermove", move); g.addEventListener("pointerup", up);
    }));
  }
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
    const classCard = c => `<a class="card class-card" href="#/class/${esc(c.id)}">${tileH("🧬", "#30d158", esc(c.name))}
        <div class="kicker">Next · ${esc(nextOf(c))}</div>
        ${isTeacherOf(c) ? `<div class="small muted">Join code <span class="code">${esc(c.code)}</span></div>` : `<div class="small muted">Open class 进入 →</div>`}</a>`;
    const newClassCard = `<div class="card class-card new-card">${tileH("＋", "#0a84ff", "New class 创建班级")}
        <form id="f-new"><input name="name" required placeholder="e.g. AS Biology 12B"><div class="actions" style="margin-top:.6rem"><button type="submit">Create 创建</button></div><p class="error"></p></form></div>`;

    const stat = (n, label) => `<div class="stat-box"><div class="big-num">${n}</div><div class="small muted">${label}</div></div>`;
    const dash = teacher
      ? `${tileH("📊", "#5e5ce6", "Dashboard 概览")}
         <div class="stats">${stat(classes.length, "Classes 班级")}${stat(per.reduce((a, p) => a + p.studs.length, 0), "Students 学生")}${stat(slots.length, "Lessons / week 每周课时")}${stat(per.reduce((a, p) => a + p.res.filter(r => Date.parse(r.created_at) > week).length, 0), "New resources (7 days) 新资料")}</div>
         <table class="dash-t"><tr><th>Class</th><th>Students</th><th>Resources</th><th>Next lesson</th></tr>
         ${per.map(p => `<tr><td>${clsLink(p.c)}</td><td>${p.studs.length}</td><td>${p.res.length}</td><td class="small">${esc(nextOf(p.c))}</td></tr>`).join("")}</table>`
      : `${tileH("📊", "#5e5ce6", "Dashboard 概览")}
         <div class="stats">${stat(classes.length, "Classes 班级")}${stat(slots.length, "Lessons / week 每周课时")}${stat(per.reduce((a, p) => a + p.res.filter(r => Date.parse(r.created_at) > week).length, 0), "New resources (7 days) 新资料")}${stat(per.reduce((a, p) => a + p.ann.filter(x => Date.parse(x.created_at) > week).length, 0), "New announcements 新公告")}</div>`;

    const folder = `<button class="folder" id="open-folder" type="button">
        <span class="folder-grid">${classes.slice(0, 8).map(c => `<span class="mini">${esc(c.name.split(" ")[0])}</span>`).join("")}<span class="mini plus">＋</span></span></button>
        <div class="folder-label">My classes 我的班级 · ${classes.length}</div>`;

    $app.innerHTML = `
      <div class="home-head"><div class="hello">${esc(greet[0])}, ${esc(me.full_name)} <span class="zh">${greet[1]}</span></div>
        <div class="muted">${esc(dateStr)} · ${today.length} lesson(s) today</div></div>
      <div class="bento">
        ${teacher ? "" : tile("kt", keyTermHTML(kt))}
        ${tile("cal", `<div id="cal">${calendarHTML(slots, calMode, dls)}</div>`)}
        ${tile("dash", dash)}
        ${tile("due", `${tileH("⏰", "#ff3b30", "Due soon 即将截止")}
          ${dueSoon.length ? dueSoon.map(d => `<div class="li"><span><b>${esc(d.title)}</b><br><span class="small">${clsLink(d.cls)} · ${esc(fmtDue(d.due_at))}</span></span>${dueLabel(d.due_at)}</div>`).join("") : `<p class="muted">Nothing due in the next 2 weeks. 两周内没有截止任务。</p>`}
          ${teacher ? `<p class="small muted" style="margin-top:.6rem">Add deadlines in a class → Deadlines tab. 在班级的“截止日期”中添加。</p>` : ""}`)}
        ${teacher ? "" : tile("ann", `${tileH("📣", "#ff9f0a", "Announcements 公告")}
          ${anns.length ? anns.map(a => `<div class="li"><a href="#/class/${esc(a.cls.id)}" style="color:inherit;text-decoration:none">${a.pinned ? "📌 " : ""}<b>${esc(a.title)}</b></a>${clsLink(a.cls)}</div>`).join("") : `<p class="muted">No announcements yet. 暂无公告。</p>`}`)}
        ${teacher ? tile("classes", folder, "folder-tile") : classes.map(c => tile("class-" + c.id, classCard(c).replace(/^<a class="card class-card"/, '<a class="class-link"'))).join("")}
        ${teacher ? "" : tile("new", `${tileH("＋", "#0a84ff", "Join a class 加入班级")}
          <form id="f-join"><input name="code" required placeholder="Class code 班级代码" style="text-transform:uppercase"><div class="actions" style="margin-top:.6rem"><button type="submit">Join 加入</button></div><p class="error"></p></form>`)}
      </div>
      <div class="folder-overlay" id="folder-ov" hidden>
        <div class="folder-open"><div class="folder-title">My classes 我的班级</div>
          <div class="folder-items">${classes.map(classCard).join("")}${teacher ? newClassCard : ""}</div></div>
      </div>`;
    bindResize();
    const bindCal = () => document.querySelectorAll("[data-cal]").forEach(b => b.onclick = () => {
      localStorage.setItem("biolawgy_cal", b.dataset.cal); document.getElementById("cal").innerHTML = calendarHTML(slots, b.dataset.cal, dls); bindCal();
    });
    bindCal();
    const ov = document.getElementById("folder-ov"), of = document.getElementById("open-folder");
    if (of) of.onclick = () => { ov.hidden = false; requestAnimationFrame(() => ov.classList.add("show")); };
    const closeFolder = () => { ov.classList.remove("show"); setTimeout(() => ov.hidden = true, 250); };
    ov.onclick = e => { if (e.target === ov) closeFolder(); };
    document.onkeydown = e => { if (e.key === "Escape" && !ov.hidden) closeFolder(); };
    const fn = document.getElementById("f-new");
    if (fn) onSubmit(fn, async d => { const c = await API.createClass(d.name.trim()); toast("Class created. Code: " + c.code); location.hash = "#/class/" + c.id; });
    const fj = document.getElementById("f-join");
    if (fj) onSubmit(fj, async d => { const c = await API.joinClass(d.code); toast("Joined " + c.name); location.hash = "#/class/" + c.id; });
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
  async function viewClass(id, tab) {
    const c = await API.getClass(id);
    const teacher = isTeacherOf(c);
    if (!TABS.some(t => t[0] === tab && (!t[3] || teacher))) tab = "announcements";
    const slots = await API.listTimetable(c.id);
    const nx = slots.slice().sort((a, b) => ((a.day - todayNum() + 7) % 7) - ((b.day - todayNum() + 7) % 7) || a.start_time.localeCompare(b.start_time))[0];
    const nextLesson = nx ? `Next lesson 下一节课: ${DAYS[nx.day][0]} ${nx.start_time}–${nx.end_time} · ${nx.room}` : "No lessons in the timetable yet.";
    $app.innerHTML = `
      <div class="card class-hero">
        <div><a href="#/" class="small">← ${T("All classes", "所有班级")}</a>
          <h1>${esc(c.name)}</h1>
          <div class="muted">${esc(nextLesson)}</div></div>
        ${teacher ? `<div class="stat"><div class="kicker">Join code 班级代码</div><span class="code" style="font-size:1.3rem">${esc(c.code)}</span></div>` : ""}
      </div>
      <nav class="tabs">${TABS.filter(t => !t[3] || teacher).map(t =>
        `<a href="#/class/${esc(id)}/${t[0]}" class="${t[0] === tab ? "active" : ""}">${T(t[1], t[2])}</a>`).join("")}</nav>
      <section id="pane"></section>`;
    const pane = document.getElementById("pane");
    await ({ announcements: paneAnnouncements, timetable: paneTimetable, resources: paneResources, deadlines: paneDeadlines, students: paneStudents, settings: paneSettings })[tab](c, pane, teacher);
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

  async function paneResources(c, pane, teacher) {
    const list = await API.listResources(c.id);
    const icon = r => r.kind === "file" ? (/\.pdf$/i.test(r.file_name || "") ? "📕" : /\.pptx?$/i.test(r.file_name || "") ? "📊" : /\.docx?$/i.test(r.file_name || "") ? "📘" : "📄") : "🔗";
    const draw = q => {
      q = (q || "").toLowerCase();
      const shown = list.filter(r => !q || (r.title + " " + r.topic).toLowerCase().includes(q));
      const topics = [...new Set(shown.map(r => r.topic))].sort((a, b) => (parseInt(a) || 99) - (parseInt(b) || 99) || a.localeCompare(b));
      document.getElementById("res-list").innerHTML = topics.map(tp => `<div class="topic card"><h3>${esc(tp)}</h3>
          ${shown.filter(r => r.topic === tp).map(r => `<div class="res">
            <a href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener" ${r.kind === "file" && r.url.startsWith("data:") ? `download="${esc(r.file_name)}"` : ""}><span class="icon">${icon(r)}</span>${esc(r.title)}</a>
            <span class="row"><span class="small muted">${new Date(r.created_at).toLocaleDateString()}</span>
            ${teacher ? `<button class="danger" data-del="${esc(r.id)}">Delete</button>` : ""}</span></div>`).join("")}
        </div>`).join("") || `<p class="muted">No resources found. 没有找到资料。</p>`;
      document.querySelectorAll("#res-list [data-del]").forEach(b => b.onclick = async () => {
        if (!confirm("Delete this resource?")) return;
        await API.deleteResource(c.id, b.dataset.del); reload();
      });
    };
    pane.innerHTML = `
      <input class="search" id="res-q" placeholder="Search 搜索…" style="margin-bottom:1rem">
      ${teacher ? `<details class="card"><summary>+ ${T("Add a resource", "上传资料")}</summary>
        <form id="f-res">
          <label>Title 标题</label><input name="title" required placeholder="e.g. Unit 4 slides">
          <label>Topic 单元</label><input name="topic" list="topics" required placeholder="Choose or type 选择或输入">
          <datalist id="topics">${CFG.TOPICS.map(t => `<option value="${esc(t)}">`).join("")}</datalist>
          <label>Upload a file 上传文件</label><input name="file" type="file">
          <label>…or paste a link 或粘贴链接</label><input name="url" type="url" placeholder="https://">
          <div class="actions"><button type="submit">Add 添加</button></div><p class="error"></p>
        </form></details>` : ""}
      <div id="res-list"></div>`;
    draw("");
    document.getElementById("res-q").addEventListener("input", e => draw(e.target.value));
    const f = document.getElementById("f-res");
    if (f) onSubmit(f, async (d, form) => {
      const file = form.file.files[0] || null;
      if (!file && !d.url) throw new Error("Please choose a file or paste a link. 请选择文件或粘贴链接。");
      await API.addResource(c.id, { title: d.title, topic: d.topic, url: d.url, file });
      toast("Resource added"); reload();
    });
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
