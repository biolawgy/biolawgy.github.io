// ClassHub app: simple hash router + views. No build step needed.
(function () {
  const CFG = window.CLASSHUB_CONFIG;
  const $app = document.getElementById("app");
  const DAYS = [null, ["Mon", "周一"], ["Tue", "周二"], ["Wed", "周三"], ["Thu", "周四"], ["Fri", "周五"], ["Sat", "周六"], ["Sun", "周日"]];
  let me = null;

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
      <div class="auth card">
        <h1>${T("Welcome", "欢迎")}</h1>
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
      </div>`;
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
  async function viewDashboard() {
    const classes = await API.listClasses();
    const slots = (await Promise.all(classes.map(async c => (await API.listTimetable(c.id)).map(s => ({ ...s, cls: c })))) ).flat();
    const today = slots.filter(s => s.day === todayNum()).sort((a, b) => a.start_time.localeCompare(b.start_time));
    const teacher = me.role === "teacher";

    $app.innerHTML = `
      <h1>${T("Hello, " + me.full_name, "你好")}</h1>
      <div class="card">
        <h2>${T("Today's lessons", "今天的课")}</h2>
        ${today.length ? today.map(s => `<div class="slot"><span class="cls">${esc(s.cls.name)}</span> · ${esc(s.start_time)}–${esc(s.end_time)} · ${esc(s.room)} ${s.note ? "· " + esc(s.note) : ""}</div>`).join("")
          : `<p class="muted">No lessons today. 今天没有课。</p>`}
      </div>
      <h2>${T("My classes", "我的班级")}</h2>
      <div class="grid">
        ${classes.map(c => `<a class="card class-card" href="#/class/${esc(c.id)}">
            <h3>${esc(c.name)}</h3>
            ${isTeacherOf(c) ? `<span class="small muted">Join code 班级代码: <span class="code">${esc(c.code)}</span></span>` : `<span class="small muted">Open class 进入 →</span>`}
          </a>`).join("") || `<p class="muted">No classes yet. 还没有班级。</p>`}
      </div>
      <div class="card" style="margin-top:1rem">
        ${teacher ? `
          <h2>${T("Create a class", "创建班级")}</h2>
          <form id="f-new" class="row"><input name="name" required placeholder="e.g. AS Biology 12B" style="flex:1;min-width:200px"><button type="submit">Create 创建</button><p class="error"></p></form>
        ` : `
          <h2>${T("Join another class", "加入班级")}</h2>
          <form id="f-join" class="row"><input name="code" required placeholder="Class code 班级代码" style="flex:1;min-width:160px;text-transform:uppercase"><button type="submit">Join 加入</button><p class="error"></p></form>
        `}
      </div>`;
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
    $app.innerHTML = `
      <p class="small"><a href="#/">← ${T("All classes", "所有班级")}</a></p>
      <div class="spread"><h1>${esc(c.name)}</h1>
        ${teacher ? `<span class="small muted">Join code 班级代码: <span class="code">${esc(c.code)}</span></span>` : ""}</div>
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

  API.init().then(route);
})();
