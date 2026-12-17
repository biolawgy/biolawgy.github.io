# BioLawgy (ClassHub) — my class learning platform

A free, simple learning platform for my classes. Each class has its own page.

**Phase 1 (now):** logins, class pages, announcements, timetable, resources.
**Coming next:** quizzes with auto-marking + gradebook (Phase 2), homework upload (Phase 3), Q&A channel + forum (Phase 4).

Every page shows English with Simplified Chinese (中文) for students.

---

## Try it now (demo mode, no accounts)

Open the site. You see a yellow **Demo mode** bar. Click **Teacher view** or **Student view**.
Demo data is saved only in your browser. Students cannot see it.

Demo logins: teacher `teacher@demo` / `demo`, student `s001` / `demo`, class code `BIO12A`.

---

## Go live (free) — about 20 minutes, once

### 1. Put the site on GitHub Pages
1. The repository must be **public** (free Pages only works on public repos).
2. Repo **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)` → Save**.
3. After 1–2 minutes your site is at `https://<your-github-name>.github.io/<repo-name>/`.

### 2. Make a free Supabase project (logins + database + files)
1. Go to <https://supabase.com> → sign up → **New project**. Pick region **Singapore** (closest to China). Save the database password somewhere safe.
2. **SQL Editor → New query.** Open `supabase/schema.sql`, change `YOUR_EMAIL@example.com` to **your** email, paste everything, click **Run**.
3. **Authentication → Sign In / Providers → Email:** turn **OFF** "Confirm email". (Students log in with a student ID, not a real email.)
4. **Authentication → Users → Add user → Create new user:** your email + a password, tick **Auto Confirm User**. This is your teacher account.
5. **Project Settings → API (or "Data API" / "API Keys"):** copy the **Project URL** and the **anon / publishable** key.

### 3. Connect the site to Supabase
Edit `js/config.js` and paste:
```js
SUPABASE_URL: "https://xxxx.supabase.co",
SUPABASE_ANON_KEY: "your-anon-key",
```
Commit. The demo bar disappears and real logins work. (The anon key is safe to be public. The database rules in `schema.sql` protect the data.)

### 4. Use it
- Log in as teacher → **Create a class** → you get a 6-letter **join code**.
- Students click **New student**, type name, student ID, password and the join code.
- To add another teacher: SQL Editor → `insert into teacher_emails values ('their@email.com');` then add them as a user (step 2.4).

---

## Things to know
- **Free Supabase pauses after ~7 days with no use** (e.g. holidays). Log in to supabase.com and click **Restore**. Takes a few minutes.
- **Free storage is 1 GB.** Files are limited to 20 MB each. Prefer PDF over PowerPoint; compress big files. Clear old files each year.
- **Forgotten student password:** Supabase → Authentication → Users → find `<studentID>@students.classhub.app` → reset/set password.
- **China:** GitHub Pages and Supabase can be slow or blocked in mainland China. The code is built to move later: all data calls are in `js/api.js`. To move to a mainland server, add a new backend there with the same functions. No CDNs are used; every file is local.

## Files
| File | What it does |
|---|---|
| `index.html` | The page |
| `css/style.css` | Look and colours |
| `js/config.js` | **Settings: site name, Supabase keys, topic list** |
| `js/api.js` | All data (demo backend + Supabase backend) |
| `js/app.js` | Screens: login, dashboard, class page tabs |
| `vendor/supabase.js` | Supabase library (v2.120.1), saved locally |
| `supabase/schema.sql` | Database tables + security rules |
