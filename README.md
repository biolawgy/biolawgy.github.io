# BioLawgy (ClassHub) — my class learning platform

A free, simple learning platform for my classes. Each class has its own page.

**Phase 1 (now):** logins, class pages, announcements, timetable, resources.
**Coming next:** quizzes with auto-marking + gradebook (Phase 2), homework upload (Phase 3), Q&A channel + forum (Phase 4).

Every page shows English with Simplified Chinese (中文) for students.

---

## Try it now (demo mode, no accounts)

Open the site. You see a yellow **Demo mode** bar. Click **Teacher view** or **Student view**.
Demo data is saved only in your browser. Students cannot see it.

Demo logins: teacher `teacher@demo` / `demo`, student `tom.wang` / `demo`, class code `BIO12A`.

---

## Go live (free)

👉 **Follow [SETUP.md](SETUP.md)** — a click-by-click guide (about 20–30 minutes, once).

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
