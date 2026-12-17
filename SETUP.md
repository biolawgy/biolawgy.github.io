# Biolawgy setup guide (step by step)

There are **3 parts**. Do them in order. Each step says exactly what to click.
You only do this **once**. Total time: about 20–30 minutes.

| Part | What it does | Time |
|---|---|---|
| A. Turn on the website | Puts Biolawgy on the internet (demo mode) | 3 min |
| B. Make a Supabase project | Gives logins, a database and file storage | 15 min |
| C. Send me two codes | I connect the website to Supabase | 2 min |

---

## Part A — Turn on the website (GitHub Pages)

1. Open this link: **https://github.com/biolawgy/biolawgy.github.io/settings/pages**
2. Find the heading **"Build and deployment"**.
3. Under **"Source"**, click the drop-down. Choose **"Deploy from a branch"**.
4. Under **"Branch"**, click the drop-down that says **"None"**. Choose **"main"**.
5. The next drop-down should say **"/ (root)"**. Leave it.
6. Click **Save**.
7. Wait **2 minutes**. Refresh the page. At the top you will see:
   *"Your site is live at https://biolawgy.github.io/"*
8. Click that link. You should see Biolawgy with a yellow **"Demo mode"** bar. ✅

---

## Part B — Make a free Supabase project

### B1. Sign up
1. Open **https://supabase.com** and click **"Start your project"** (top right).
2. Click **"Continue with GitHub"**. (Easiest: you already have GitHub.)
3. If GitHub asks *"Authorize Supabase?"*, click **Authorize**.

### B2. Create the project
1. You see **"Create a new organization"**. Name: `Biolawgy`. Type: **Personal**. Plan: **Free - $0/month**. Click **Create organization**.
2. You see **"Create a new project"**. Fill in:
   - **Project name:** `biolawgy`
   - **Database Password:** click **"Generate a password"**, then **copy it and save it** somewhere (e.g. Notes app). You rarely need it, but don't lose it.
   - **Region:** choose **Southeast Asia (Singapore)**. (Closest to China = fastest.)
3. Click **Create new project**.
4. Wait about **2 minutes** while it says *"Setting up project"*.

### B3. Build the database (copy and paste once)
1. Open this file in a new tab: **https://github.com/biolawgy/biolawgy.github.io/blob/main/supabase/schema.sql**
2. Click the **copy icon** (two small squares, top right of the code box). This copies everything.
3. Go back to Supabase. In the **left menu**, click **SQL Editor** (icon looks like `>_`).
4. Click **"+ New query"** (or you may already see an empty box).
5. Click inside the big box and **paste** (⌘ + V).
6. Near the top of the pasted text, find this line:
   ```
   insert into public.teacher_emails (email) values ('YOUR_EMAIL@example.com')
   ```
   Change `YOUR_EMAIL@example.com` to **your own email**. Keep the `' '` quote marks.
7. Click the green **Run** button (bottom right), or press ⌘ + Enter.
8. If Supabase shows a warning like *"Potential issue detected… destructive operation"*, click **"Run this query"**. (It is safe: it only sets things up.)
9. At the bottom you should see **"Success. No rows returned"**. ✅

### B4. Let students log in with a student ID
1. In the **left menu**, click **Authentication** (icon looks like a person).
2. Click **Sign In / Providers** (in the Authentication menu; older screens call it *Providers*).
3. Click **Email**.
4. Turn **OFF** the switch **"Confirm email"**.
5. Click **Save**. ✅

### B5. Make your teacher account
1. Still in **Authentication**, click **Users**.
2. Click **"Add user"** (top right) → **"Create new user"**.
3. **Email:** the **same email** you typed in step B3.6.
   **Password:** choose a password you will remember.
4. Make sure **"Auto Confirm User?"** is **ticked**.
5. Click **Create user**. ✅

### B6. Find your two codes
1. In the **left menu**, at the bottom, click **Project Settings** (gear icon ⚙️).
2. Click **Data API** (older screens: **API**). Copy the **Project URL**. It looks like `https://abcdefgh.supabase.co`.
3. Click **API Keys**. Copy the key called **anon public** (or **Publishable key**). It is a long text, starting with `eyJ…` or `sb_publishable_…`.
   - ⚠️ Do **NOT** copy the **service_role** / **secret** key. That one must stay secret.

---

## Part C — Send me the two codes

Paste the **Project URL** and the **anon / publishable key** in our chat.
(These two are safe to share — they are public by design. The database rules protect your data.)

I will put them into the website. After about 2 minutes:
- The yellow "Demo mode" bar is gone.
- You log in with your email + password from step B5.
- Click **Create a class** → you get a 6-letter **join code** → give it to students.
- Students click **"New student 学生注册"** and type their English first name, English surname, a password and the join code. Their username is firstname.surname (e.g. tom.wang).

---

## Problems?

| Problem | Fix |
|---|---|
| Site says 404 | Wait 2 more minutes, then refresh. Check Part A step 7. |
| "Wrong ID or password" for you | Use your **full email** (not a student ID). Check B5. |
| You log in but can't create a class | The email in B3.6 and B5 must be exactly the same. Tell me, and I'll fix it. |
| Student gets "email confirmation is ON" | Do step B4 again. |
| Site stops working after holidays | Free Supabase pauses after 7 days with no use. Log in to supabase.com → open the project → click **Restore project**. |
| A student forgot their password | Supabase → Authentication → Users → find `username@students.classhub.app` → ⋯ → change password. |

Stuck at any step? Send me a screenshot and tell me the step number (e.g. "B3.7").
