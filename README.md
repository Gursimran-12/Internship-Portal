# NetSquare Softwares — Internship Visitor Management System

---

## 📁 Project Structure

```
NetSqaure/
├── server.js           ← Express backend (start this every day)
├── database.js         ← Local JSON file storage helper
├── data.json           ← Applicant data — auto-created, NEVER commit
├── package.json
├── .env                ← Secret credentials — NEVER commit
├── .env.example        ← Template for .env (safe to commit)
├── vercel.json         ← Vercel deployment config
├── .gitignore
└── public/
    ├── index.html      ← Tablet-facing 6-step application form
    ├── dashboard.html  ← Admin dashboard (login required)
    ├── style.css       ← Shared styles
    ├── logo-horizontal.png
    ├── logo-stacked.png
    └── logo-icon.png
```

---

## ⚙️ Prerequisites

- [Node.js](https://nodejs.org/) v16 or later
- npm (comes with Node.js)

---

## 🚀 Running Locally

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
Copy `.env.example` to `.env` and fill in your values:
```bash
copy .env.example .env
```

Edit `.env`:
```env
ADMIN_USERNAME=admin
ADMIN_PASSWORD=netsquare@2026
MONGODB_URI=          # Leave blank to use local JSON file
PORT=3000
```

### 3. Start the server
```bash
node server.js
```

You should see:
```
✅  NetSquare Internship System is RUNNING!

   📋 Tablet Form  →  http://localhost:3000
   🖥  Dashboard    →  http://localhost:3000/dashboard.html
```

> **Port already in use?** Run this to free port 3000, then try again:
> ```powershell
> Get-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess | Stop-Process -Force
> ```

---

## 💻 Using on Laptop + Tablet (Local Network)

```
┌─────────────────────────────────────────────┐
│  LAPTOP (runs the server)                    │
│  IP: 192.168.1.x  (find via ipconfig)        │
│                                              │
│  Dashboard → http://localhost:3000/dashboard │
└──────────────────────┬──────────────────────┘
                       │  Same Wi-Fi network
┌──────────────────────▼──────────────────────┐
│  TABLET (visitor fills the form)             │
│  Open → http://192.168.1.x:3000              │
└─────────────────────────────────────────────┘
```

### Steps each day:
1. **On your laptop** — connect to office Wi-Fi, run `node server.js`
2. **Find your laptop IP** — open Command Prompt → type `ipconfig` → note the **IPv4 Address** (e.g. `192.168.1.5`)
3. **On the tablet** — open browser → go to `http://192.168.1.5:3000`
4. **Hand tablet to visitor** — they complete the 6-step application form
5. **View submissions** — on your laptop at `http://localhost:3000/dashboard.html`

---

## 🔐 Admin Dashboard

| Field | Default |
|---|---|
| URL | `http://localhost:3000/dashboard.html` |

**To change credentials:** edit `ADMIN_USERNAME` and `ADMIN_PASSWORD` in your `.env` file (then restart the server).

**Features:**
- View all applicant submissions
- Search by name, phone, city, or App ID
- Click any row to see full applicant profile
- Delete individual records
- Export all data as CSV

---

## 🗄️ Database

### Mode 1 — Local JSON file (default, no setup)
If `MONGODB_URI` is not set in `.env`, data is stored in `data.json` locally.
- ✅ Zero setup
- ✅ Works offline
- ❌ Not suitable for Vercel deployment (files don't persist on serverless)

### Mode 2 — MongoDB Atlas (cloud, required for Vercel)

1. Create a free account at [mongodb.com/atlas](https://www.mongodb.com/cloud/atlas/register)
2. Create a **free M0 cluster** (no credit card required)
3. Create a **database user** with a password
4. Go to **Network Access** → Add IP `0.0.0.0/0` (allow all)
5. Click **Connect** → **Drivers** → copy your connection string:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/netsquare
   ```
6. Paste it into your `.env`:
   ```env
   MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/netsquare?retryWrites=true&w=majority
   ```
7. Restart the server — you'll see `✅ Connected to MongoDB Atlas`

> The server **auto-detects** which mode to use — no code changes needed.

---

## ☁️ Vercel Deployment (Free)

### Step 1 — Prepare Git repository
```bash
git init
git add .
git commit -m "Initial commit"
```
Create a new repo on [github.com](https://github.com) and push:
```bash
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

### Step 2 — Set up MongoDB Atlas
Follow [Database → Mode 2](#mode-2--mongodb-atlas-cloud-required-for-vercel) above before deploying.

### Step 3 — Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) → sign in with GitHub
2. Click **New Project** → import your GitHub repository
3. Add these **Environment Variables** in Vercel dashboard:

   | Key | Value |
   |---|---|
   | `ADMIN_USERNAME` | `admin` |
   | `ADMIN_PASSWORD` | `netsquare@2026` |
   | `MONGODB_URI` | *(your Atlas connection string)* |

4. Click **Deploy** 🎉

Vercel provides a free URL like `https://your-project.vercel.app`

---

## 🚫 What NOT to commit to Git

These are already excluded in `.gitignore`:

| File | Reason |
|---|---|
| `node_modules/` | Installed automatically via `npm install` |
| `.env` | Contains your **password** and **DB credentials** |
| `data.json` | Contains **real applicant personal data** (sensitive) |

---

## 📋 API Reference

All dashboard endpoints require the `x-auth-token` header.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/login` | ❌ | Authenticate, returns session token |
| `POST` | `/api/submit` | ❌ | Submit new application |
| `GET` | `/api/applicants` | ✅ | Get all applications |
| `DELETE` | `/api/applicants/:id` | ✅ | Delete an application |
| `GET` | `/api/export?token=...` | ✅ | Download all data as CSV |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Backend | Node.js + Express |
| Frontend | Vanilla HTML / CSS / JavaScript |
| Storage (local) | JSON file (`data.json`) |
| Storage (cloud) | MongoDB Atlas |
| Hosting | Vercel (free tier) |
| Auth | Token-based sessions (in-memory, 8hr TTL) |

---

*Built for NetSquare Softwares — Build • Automate • Grow*
