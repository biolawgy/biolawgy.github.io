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

  // ---- tile sizes (saved per user in this browser) ----
  const SIZES = [[1, 1], [2, 1], [3, 1], [1, 2], [2, 2]];
  const DEFAULT_SIZE = { kt: 1, today: 0, ann: 1, classes: 0, new: 0 };
  const sizeKey = () => "biolawgy_tiles_" + (me ? me.id : "");
  const loadSizes = () => { try { return JSON.parse(localStorage.getItem(sizeKey())) || {}; } catch { return {}; } };
  function tile(id, inner, extraClass = "") {
    const saved = loadSizes(); const k = saved[id] ?? DEFAULT_SIZE[id] ?? 0; const [w, h] = SIZES[k];
    return `<div class="card tile ${extraClass}" data-tile="${esc(id)}" style="grid-column:span ${w};grid-row:span ${h}">
      <button class="resize" title="Change size 改变大小" data-size="${k}">⤢</button>${inner}</div>`;
  }
  function bindResize() {
    $app.querySelectorAll(".tile .resize").forEach(b => b.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      const t = b.closest(".tile"); const k = (+b.dataset.size + 1) % SIZES.length; const [w, h] = SIZES[k];
      b.dataset.size = k; t.style.gridColumn = `span ${w}`; t.style.gridRow = `span ${h}`;
      const all = loadSizes(); all[t.dataset.tile] = k; localStorage.setItem(sizeKey(), JSON.stringify(all));
      toast(`Size ${w}×${h} saved 已保存`);
    });
  }

  async function viewDashboard() {
    const classes = await API.listClasses();
    const per = await Promise.all(classes.map(async c => ({ c, slots: await API.listTimetable(c.id), ann: await API.listAnnouncements(c.id) })));
    const today = per.flatMap(p => p.slots.filter(s => s.day === todayNum()).map(s => ({ ...s, cls: p.c }))).sort((a, b) => a.start_time.localeCompare(b.start_time));
    const anns = per.flatMap(p => p.ann.map(a => ({ ...a, cls: p.c }))).sort((a, b) => (b.pinned - a.pinned) || b.created_at.localeCompare(a.created_at)).slice(0, 4);
    const teacher = me.role === "teacher";
    const hour = new Date().getHours();
    const greet = hour < 12 ? ["Good morning", "早上好"] : hour < 18 ? ["Good afternoon", "下午好"] : ["Good evening", "晚上好"];
    const dateStr = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    const nextOf = c => { const s = per.find(p => p.c.id === c.id).slots.slice().sort((a, b) => ((a.day - todayNum() + 7) % 7) - ((b.day - todayNum() + 7) % 7) || a.start_time.localeCompare(b.start_time))[0]; return s ? `${DAYS[s.day][0]} ${s.start_time} · ${s.room}` : "No lessons set"; };
    const kt = Math.floor(Math.random() * KEY_TERMS.length); // new term on every refresh
    const classCard = c => `<a class="card class-card" href="#/class/${esc(c.id)}">${tileH("🧬", "#30d158", esc(c.name))}
        <div class="kicker">Next · ${esc(nextOf(c))}</div>
        ${isTeacherOf(c) ? `<div class="small muted">Join code <span class="code">${esc(c.code)}</span></div>` : `<div class="small muted">Open class 进入 →</div>`}</a>`;
    const folder = `<button class="folder" id="open-folder" type="button">
        <span class="folder-grid">${classes.slice(0, 9).map(c => `<span class="mini">${esc(c.name.split(" ")[0])}</span>`).join("")}</span></button>
        <div class="folder-label">My classes 我的班级 · ${classes.length}</div>`;

    $app.innerHTML = `
      <div class="home-head onphoto">
        <div class="hello">${esc(greet[0])}, ${esc(me.full_name)} <span class="zh">${greet[1]}</span></div><div class="muted">${esc(dateStr)} · ${today.length} lesson(s) today</div></div>
      <div class="bento">
        ${tile("kt", keyTermHTML(kt))}
        ${tile("today", `${tileH("📅", "#ff3b30", "Today 今天")}
          ${today.length ? today.map(s => `<div class="li"><span>${esc(s.start_time)} <b>${esc(s.cls.name)}</b></span><span class="tag">${esc(s.room)}</span></div>`).join("") : `<p class="muted">No lessons today. 今天没有课。</p>`}`)}
        ${tile("ann", `${tileH("📣", "#ff9f0a", "Announcements 公告")}
          ${anns.length ? anns.map(a => `<a class="li" style="text-decoration:none;color:inherit" href="#/class/${esc(a.cls.id)}"><span>${a.pinned ? "📌 " : ""}<b>${esc(a.title)}</b></span><span class="muted small">${esc(a.cls.name)}</span></a>`).join("") : `<p class="muted">No announcements yet. 暂无公告。</p>`}`)}
        ${teacher ? tile("classes", folder, "folder-tile") : classes.map(c => tile("class-" + c.id, classCard(c).replace(/^<a class="card class-card"/, '<a class="class-link"'))).join("")}
        ${tile("new", teacher ? `
          ${tileH("＋", "#0a84ff", "New class 创建班级")}
          <form id="f-new"><input name="name" required placeholder="e.g. AS Biology 12B"><div class="actions" style="margin-top:.6rem"><button type="submit">Create 创建</button></div><p class="error"></p></form>
        ` : `
          ${tileH("＋", "#0a84ff", "Join a class 加入班级")}
          <form id="f-join"><input name="code" required placeholder="Class code 班级代码" style="text-transform:uppercase"><div class="actions" style="margin-top:.6rem"><button type="submit">Join 加入</button></div><p class="error"></p></form>
        `)}
      </div>
      <div class="folder-overlay" id="folder-ov" hidden>
        <div class="folder-open"><div class="folder-title">My classes 我的班级</div>
          <div class="folder-items">${classes.map(classCard).join("") || `<p class="muted">No classes yet.</p>`}</div></div>
      </div>`;
    bindResize();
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
    await ({ announcements: paneAnnouncements, timetable: paneTimetable, resources: paneResources, students: paneStudents, settings: paneSettings })[tab](c, pane, teacher);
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
