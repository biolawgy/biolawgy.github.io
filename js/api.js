// ClassHub data layer.
// The app only talks to `API`. There are two backends with the same functions:
//   DemoBackend     - saves to localStorage, no accounts needed (for trying the app)
//   SupabaseBackend - real logins, database and file storage
// To move to another server later (e.g. a host in mainland China), write a third
// backend with the same functions and pick it in makeAPI().

(function () {
  const CFG = window.CLASSHUB_CONFIG;

  function toEmail(login) {
    login = String(login || "").trim().toLowerCase();
    return login.includes("@") ? login : login + "@" + CFG.STUDENT_EMAIL_DOMAIN;
  }
  function makeCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
  const now = () => new Date().toISOString();

  // ------------------------------------------------------------------ DEMO
  function DemoBackend() {
    const KEY = "classhub_demo_v1";
    let db = JSON.parse(localStorage.getItem(KEY) || "null") || seed();
    const save = () => localStorage.setItem(KEY, JSON.stringify(db));
    save();

    function seed() {
      const t = { id: "u-teacher", email: "teacher@demo", password: "demo", full_name: "Mr Law", role: "teacher" };
      const s = { id: "u-s001", email: toEmail("tom.wang"), password: "demo", full_name: "Tom Wang", role: "student" };
      const c = { id: "c-1", name: "AS Biology 12A", code: "BIO12A", teacher_id: t.id, created_at: now() };
      const at = (d, h) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h); return x.toISOString(); };
      return {
        users: [t, s],
        classes: [c],
        enrollments: [{ class_id: c.id, student_id: s.id }],
        announcements: [
          { id: uid(), class_id: c.id, title: "Unit 4 test next Friday", body: "Revise osmosis and water potential.\n复习渗透作用和水势。", pinned: true, created_at: at(1, 9), author_id: t.id },
          { id: uid(), class_id: c.id, title: "Welcome to ClassHub!", body: "All notes and slides will be here.", pinned: false, created_at: at(5, 8), author_id: t.id }
        ],
        timetable: [
          { id: uid(), class_id: c.id, day: 1, start_time: "08:00", end_time: "09:20", room: "Lab 2", note: "" },
          { id: uid(), class_id: c.id, day: 3, start_time: "10:40", end_time: "12:00", room: "Lab 2", note: "Practical" },
          { id: uid(), class_id: c.id, day: 5, start_time: "13:30", end_time: "14:50", room: "Room 305", note: "" }
        ],
        deadlines: [
          { id: uid(), class_id: c.id, title: "Unit 4 past-paper worksheet", details: "Paper 2 questions 1–6. Hand in on paper.", due_at: new Date(Date.now() + 3 * 864e5).toISOString(), created_at: now() }
        ],
        resources: [
          { id: uid(), class_id: c.id, title: "Unit 4 slides", topic: "4 Cell membranes and transport", kind: "link", url: "https://example.com/unit4.pptx", created_at: at(2, 10) },
          { id: uid(), class_id: c.id, title: "Unit 3 enzyme practice questions", topic: "3 Enzymes", kind: "link", url: "https://example.com/unit3.pdf", created_at: at(9, 10) }
        ],
        session: null
      };
    }
    const me = () => db.users.find(u => u.id === db.session) || null;
    const isTeacherOf = cid => { const c = db.classes.find(x => x.id === cid); return c && me() && c.teacher_id === me().id; };
    const mustTeach = cid => { if (!isTeacherOf(cid)) throw new Error("Only the teacher can do this."); };
    const byDate = (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.created_at.localeCompare(a.created_at);

    return {
      mode: "demo",
      async init() {},
      async currentUser() { const u = me(); return u && { id: u.id, full_name: u.full_name, role: u.role, email: u.email }; },
      async signIn(login, password) {
        const email = login.includes("@") ? login.trim().toLowerCase() : toEmail(login);
        const u = db.users.find(x => x.email === email && x.password === password);
        if (!u) throw new Error("Wrong ID or password. 账号或密码错误。");
        db.session = u.id; save();
      },
      async signUp({ name, login, password, code }) {
        const email = toEmail(login);
        if (db.users.some(x => x.email === email)) throw new Error("This ID is already used.");
        const c = db.classes.find(x => x.code === String(code).trim().toUpperCase());
        if (!c) throw new Error("Class code not found. 找不到班级代码。");
        const u = { id: uid(), email, password, full_name: name, role: "student" };
        db.users.push(u); db.enrollments.push({ class_id: c.id, student_id: u.id }); db.session = u.id; save();
      },
      async signOut() { db.session = null; save(); },
      async resetDemo() { localStorage.removeItem(KEY); db = seed(); save(); },

      async listClasses() {
        const u = me(); if (!u) return [];
        const mine = db.classes.filter(c => c.teacher_id === u.id || db.enrollments.some(e => e.class_id === c.id && e.student_id === u.id));
        return mine.map(c => ({ ...c }));
      },
      async getClass(id) {
        const c = (await this.listClasses()).find(x => x.id === id);
        if (!c) throw new Error("Class not found.");
        return c;
      },
      async createClass(name) {
        const u = me(); if (!u || u.role !== "teacher") throw new Error("Only teachers can create classes.");
        const c = { id: uid(), name, code: makeCode(), teacher_id: u.id, created_at: now() };
        db.classes.push(c); save(); return c;
      },
      async renameClass(id, name) { mustTeach(id); db.classes.find(c => c.id === id).name = name; save(); },
      async deleteClass(id) {
        mustTeach(id);
        for (const t of ["announcements", "timetable", "resources", "enrollments"]) db[t] = db[t].filter(r => r.class_id !== id);
        db.classes = db.classes.filter(c => c.id !== id); save();
      },
      async joinClass(code) {
        const c = db.classes.find(x => x.code === String(code).trim().toUpperCase());
        if (!c) throw new Error("Class code not found. 找不到班级代码。");
        if (!db.enrollments.some(e => e.class_id === c.id && e.student_id === me().id)) db.enrollments.push({ class_id: c.id, student_id: me().id });
        save(); return c;
      },
      async listStudents(cid) {
        mustTeach(cid);
        return db.enrollments.filter(e => e.class_id === cid).map(e => db.users.find(u => u.id === e.student_id))
          .map(u => ({ id: u.id, full_name: u.full_name, login: u.email.split("@")[0] }));
      },
      async removeStudent(cid, sid) { mustTeach(cid); db.enrollments = db.enrollments.filter(e => !(e.class_id === cid && e.student_id === sid)); save(); },

      async listAnnouncements(cid) { return db.announcements.filter(a => a.class_id === cid).sort(byDate); },
      async addAnnouncement(cid, { title, body, pinned }) { mustTeach(cid); db.announcements.push({ id: uid(), class_id: cid, title, body, pinned: !!pinned, created_at: now(), author_id: me().id }); save(); },
      async deleteAnnouncement(cid, id) { mustTeach(cid); db.announcements = db.announcements.filter(a => a.id !== id); save(); },

      async listTimetable(cid) { return db.timetable.filter(t => t.class_id === cid); },
      async addSlot(cid, slot) { mustTeach(cid); db.timetable.push({ id: uid(), class_id: cid, ...slot }); save(); },
      async deleteSlot(cid, id) { mustTeach(cid); db.timetable = db.timetable.filter(t => t.id !== id); save(); },

      async listResources(cid) { return db.resources.filter(r => r.class_id === cid).sort(byDate).map(r => ({ ...r })); },
      async addResource(cid, { title, topic, url, file, onProgress, also = [] }) {
        mustTeach(cid); also.forEach(mustTeach);
        let kind = "link", link = url;
        if (file) {
          if (file.size > 2 * 1024 * 1024) throw new Error("Demo mode keeps files up to 2 MB. Use a link, or go live with Supabase.");
          link = await new Promise((ok, bad) => { const r = new FileReader(); r.onprogress = e => onProgress && e.lengthComputable && onProgress(e.loaded / e.total); r.onload = () => ok(r.result); r.onerror = bad; r.readAsDataURL(file); });
          kind = "file";
        }
        for (const k of [cid, ...also]) db.resources.push({ id: uid(), class_id: k, title, topic, kind, url: link, file_name: file ? file.name : null, created_at: now() });
        save();
      },
      async copyResources(cid, rows) { mustTeach(cid); rows.forEach(r => db.resources.push({ ...r, id: uid(), class_id: cid, created_at: now() })); save(); },
      async renameResource(cid, id, title) { mustTeach(cid); const r = db.resources.find(x => x.id === id); if (r) r.title = title; save(); },
      async moveResource(cid, id, topic) { mustTeach(cid); const r = db.resources.find(x => x.id === id); if (r) r.topic = topic; save(); },
      async deleteResource(cid, id) { mustTeach(cid); db.resources = db.resources.filter(r => r.id !== id); save(); },
      async addFolder(cid, name) { mustTeach(cid); db.resources.push({ id: uid(), class_id: cid, title: name, topic: "", kind: "folder", url: "", created_at: now() }); save(); },

      async listDeadlines(cid) { return (db.deadlines ||= []).filter(d => d.class_id === cid).sort((a, b) => a.due_at.localeCompare(b.due_at)); },
      async addDeadline(cid, { title, details, due_at }) { mustTeach(cid); (db.deadlines ||= []).push({ id: uid(), class_id: cid, title, details, due_at, created_at: now() }); save(); },
      async deleteDeadline(cid, id) { mustTeach(cid); db.deadlines = (db.deadlines || []).filter(d => d.id !== id); save(); }
    };
  }

  // -------------------------------------------------------------- SUPABASE
  function SupabaseBackend() {
    const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
    const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
    let profile = null;

    return {
      mode: "live",
      async init() {},
      async currentUser() {
        const { data } = await sb.auth.getSession();
        const user = data.session && data.session.user;
        if (!user) { profile = null; return null; }
        if (!profile || profile.id !== user.id) {
          profile = ok(await sb.from("profiles").select("id, full_name, role").eq("id", user.id).single());
        }
        return { ...profile, email: user.email };
      },
      async signIn(login, password) {
        const { error } = await sb.auth.signInWithPassword({ email: toEmail(login), password });
        if (error) throw new Error("Wrong ID or password. 账号或密码错误。");
      },
      async signUp({ name, login, password, code }) {
        // Check the class code first, so students don't create accounts with a wrong code.
        const exists = ok(await sb.rpc("class_code_exists", { p_code: String(code).trim().toUpperCase() }));
        if (!exists) throw new Error("Class code not found. 找不到班级代码。");
        const res = await sb.auth.signUp({ email: toEmail(login), password, options: { data: { full_name: name } } });
        if (res.error) throw new Error(res.error.message);
        if (!res.data.session) throw new Error("Account made, but email confirmation is ON in Supabase. Turn it off (see README), then log in.");
        await this.joinClass(code);
      },
      async signOut() { profile = null; await sb.auth.signOut(); },

      async listClasses() { return ok(await sb.from("classes").select("*").order("name")); },
      async getClass(id) { return ok(await sb.from("classes").select("*").eq("id", id).single()); },
      async createClass(name) {
        const me = await this.currentUser();
        return ok(await sb.from("classes").insert({ name, code: makeCode(), teacher_id: me.id }).select().single());
      },
      async renameClass(id, name) { ok(await sb.from("classes").update({ name }).eq("id", id)); },
      async deleteClass(id) { ok(await sb.from("classes").delete().eq("id", id)); },
      async joinClass(code) { return ok(await sb.rpc("join_class", { p_code: String(code).trim().toUpperCase() })); },
      async listStudents(cid) {
        const rows = ok(await sb.from("enrollments").select("student_id, profiles(full_name, login)").eq("class_id", cid));
        return rows.map(r => ({ id: r.student_id, full_name: r.profiles.full_name, login: r.profiles.login }));
      },
      async removeStudent(cid, sid) { ok(await sb.from("enrollments").delete().eq("class_id", cid).eq("student_id", sid)); },

      async listAnnouncements(cid) {
        return ok(await sb.from("announcements").select("*").eq("class_id", cid)
          .order("pinned", { ascending: false }).order("created_at", { ascending: false }));
      },
      async addAnnouncement(cid, { title, body, pinned }) {
        const me = await this.currentUser();
        ok(await sb.from("announcements").insert({ class_id: cid, title, body, pinned: !!pinned, author_id: me.id }));
      },
      async deleteAnnouncement(cid, id) { ok(await sb.from("announcements").delete().eq("id", id)); },

      async listTimetable(cid) { return ok(await sb.from("timetable").select("*").eq("class_id", cid)); },
      async addSlot(cid, slot) { ok(await sb.from("timetable").insert({ class_id: cid, ...slot })); },
      async deleteSlot(cid, id) { ok(await sb.from("timetable").delete().eq("id", id)); },

      async listResources(cid) { return ok(await sb.from("resources").select("*").eq("class_id", cid).order("created_at", { ascending: false })); },
      async addResource(cid, { title, topic, url, file, onProgress, also = [] }) {
        let kind = "link", link = url, path = null;
        if (file) {
          if (file.size > 20 * 1024 * 1024) throw new Error("File is over 20 MB. Please compress it or use a link.");
          path = cid + "/" + Date.now() + "-" + file.name.replace(/[^\w.\-]+/g, "_");
          // Upload with XMLHttpRequest so we can show progress
          const token = (await sb.auth.getSession()).data.session?.access_token;
          await new Promise((res, rej) => {
            const x = new XMLHttpRequest();
            x.open("POST", CFG.SUPABASE_URL + "/storage/v1/object/resources/" + path);
            x.setRequestHeader("apikey", CFG.SUPABASE_ANON_KEY);
            x.setRequestHeader("Authorization", "Bearer " + (token || CFG.SUPABASE_ANON_KEY));
            x.setRequestHeader("Content-Type", file.type || "application/octet-stream");
            x.setRequestHeader("x-upsert", "false");
            x.upload.onprogress = e => onProgress && e.lengthComputable && onProgress(e.loaded / e.total);
            x.onload = () => x.status < 300 ? res() : rej(new Error("Upload failed: " + (JSON.parse(x.responseText || "{}").message || x.status)));
            x.onerror = () => rej(new Error("Upload failed: network error"));
            x.send(file);
          });
          link = sb.storage.from("resources").getPublicUrl(path).data.publicUrl;
          kind = "file";
        }
        ok(await sb.from("resources").insert([cid, ...also].map(k => ({ class_id: k, title, topic, kind, url: link, path, file_name: file ? file.name : null }))));
      },
      async addFolder(cid, name) {
        const { error } = await sb.from("resources").insert({ class_id: cid, title: name, topic: "", kind: "folder", url: "" });
        if (error) throw new Error(/kind_check|violates check/i.test(error.message) ? "Please run supabase/fixes/05-resource-folders.sql in Supabase first." : error.message);
      },
      async listDeadlines(cid) {
        const { data, error } = await sb.from("deadlines").select("*").eq("class_id", cid).order("due_at");
        if (error) { console.warn("Deadlines table missing? Run supabase/fixes/04-deadlines.sql", error.message); return []; }
        return data;
      },
      async addDeadline(cid, { title, details, due_at }) { ok(await sb.from("deadlines").insert({ class_id: cid, title, details, due_at })); },
      async deleteDeadline(cid, id) { ok(await sb.from("deadlines").delete().eq("id", id)); },
      async copyResources(cid, rows) { if (rows.length) ok(await sb.from("resources").insert(rows.map(r => ({ class_id: cid, title: r.title, topic: r.topic || "", kind: r.kind, url: r.url || "", path: r.path || null, file_name: r.file_name || null })))); },
      async renameResource(cid, id, title) { const d = ok(await sb.from("resources").update({ title }).eq("id", id).select("id")); if (!d || !d.length) throw new Error("Could not rename (no permission, or it was already changed). Please refresh. 无法重命名，请刷新。"); },
      async moveResource(cid, id, topic) { const d = ok(await sb.from("resources").update({ topic }).eq("id", id).select("id")); if (!d || !d.length) throw new Error("Could not move (no permission, or it was already changed). Please refresh. 无法移动，请刷新。"); },
      async deleteResource(cid, id) {
        const { data: r, error } = await sb.from("resources").select("path").eq("id", id).maybeSingle();
        if (error) throw new Error(error.message);
        if (!r) return;   // already deleted (e.g. it was inside a folder deleted in the same go)
        ok(await sb.from("resources").delete().eq("id", id));
        // the same file can be shared by several classes: only remove it when no class uses it
        if (r.path) { const { data } = await sb.from("resources").select("id").eq("path", r.path).limit(1); if (!data || !data.length) await sb.storage.from("resources").remove([r.path]); }
      }
    };
  }

  const backend = CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY ? SupabaseBackend() : DemoBackend();

  // Thin progress bar at the bottom of the page: shows while any request to the server is running.
  // One bar per user action: requests that follow each other closely (e.g. moving 10 files) count as one job.
  const Busy = (() => {
    let n = 0, total = 0, done = 0, pct = 0, timer = null, endT = null, hideT = null, el = null;
    const bar = () => el || (el = Object.assign(document.body.appendChild(document.createElement("div")), { id: "busy-bar" }));
    const set = v => { pct = Math.max(pct, Math.min(v, 100)); bar().style.transform = `scaleX(${pct / 100})`; };
    const finish = () => { clearInterval(timer); timer = null; set(100); const b = bar(); b.classList.add("done");
      hideT = setTimeout(() => { b.classList.remove("on", "done"); pct = 0; total = done = 0; b.style.transform = "scaleX(0)"; }, 450); };
    return {
      start() {
        n++; total++; clearTimeout(endT);
        if (!timer) { clearTimeout(hideT); const b = bar(); b.classList.remove("done"); b.classList.add("on"); pct = 0; set(6);
          timer = setInterval(() => set(pct + (Math.max(90 * done / total, pct) + 4 - pct) * .1 + .15), 200); }
      },
      stop() {
        n = Math.max(0, n - 1); done++; set(90 * done / total);
        if (!n) endT = setTimeout(finish, 450);   // wait briefly in case the same action sends another request
      }
    };
  })();
  window.Busy = Busy;
  window.API = new Proxy(backend, {
    get(t, k) {
      const v = t[k]; if (typeof v !== "function") return v;
      return (...a) => { Busy.start(); let r; try { r = v.apply(t, a); } catch (e) { Busy.stop(); throw e; } return Promise.resolve(r).finally(() => Busy.stop()); };
    }
  });
})();
