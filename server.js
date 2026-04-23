require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Admin Credentials (from .env) ──────────────────────────────
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'netsquare@2026';

// ── In-memory session store ─────────────────────────────────────
const sessions = new Map();
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

function createToken() {
    return crypto.randomBytes(32).toString('hex');
}

// ── Auth Middleware ─────────────────────────────────────────────
function requireAuth(req, res, next) {
    const token = req.headers['x-auth-token'] || req.query.token;
    if (!token || !sessions.has(token) || sessions.get(token) < Date.now()) {
        sessions.delete(token);
        return res.status(401).json({ success: false, error: 'Unauthorized' });
    }
    next();
}

// ═══════════════════════════════════════════════════════════════
// DATABASE LAYER — MongoDB Atlas (cloud) OR JSON file (local)
// ═══════════════════════════════════════════════════════════════
const MONGO_URI = process.env.MONGODB_URI;
let useMongoDb = false;
let db, collection;

const { readDB, writeDB } = require('./database'); // JSON fallback

let mongoError = null;

async function initDb() {
    const uri = process.env.MONGODB_URI;
    if (uri && !uri.includes('REPLACE_USER')) {
        try {
            const { MongoClient } = require('mongodb');
            const client = new MongoClient(uri);
            await client.connect();
            db = client.db('netsquare');
            collection = db.collection('applicants');
            useMongoDb = true;
            console.log('✅  Connected to MongoDB Atlas');
        } catch (err) {
            console.warn('⚠️  MongoDB connection failed:', err.message);
            mongoError = err.message;
            if (process.env.VERCEL) {
                console.error("CRITICAL: Vercel cannot use local JSON fallback. MongoDB must be configured properly.");
            }
        }
    } else {
        console.log('ℹ️  No MongoDB URI set — using local JSON file storage');
    }
}

// ── Helper: generate App ID ─────────────────────────────────────
async function generateAppId() {
    const year = new Date().getFullYear();
    if (useMongoDb) {
        const count = await collection.countDocuments();
        return `NS-${year}-${String(count + 1).padStart(4, '0')}`;
    } else {
        const localDb = readDB();
        return `NS-${year}-${String(localDb.nextId).padStart(4, '0')}`;
    }
}

// ══ Express Setup ═══════════════════════════════════════════════
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Wait for DB Connection ──────────────────────────────────────
const dbPromise = initDb().catch(err => console.error("DB Initialization failed:", err));
app.use(async (req, res, next) => {
    await dbPromise; // Ensure DB connects before processing requests (fixes Vercel cold-starts)

    // Global Vercel Guard: if Vercel fails to connect to Mongo, reject all API calls instantly
    // preventing any fallback code from touching the read-only file system.
    if (process.env.VERCEL && !useMongoDb && req.path.startsWith('/api/')) {
        return res.status(500).json({
            success: false,
            error: `Vercel Database Connection Failed.\nReason: ${mongoError || 'Unknown'}\n\nFIX: Go to MongoDB Atlas -> Network Access -> Add IP Address -> 'ALLOW ACCESS FROM ANYWHERE' (0.0.0.0/0). Vercel requires this because its IP changes constantly.`
        });
    }

    next();
});


// ── POST /api/login ─────────────────────────────────────────────
app.post('/api/login', (req, res) => {
    const { username, password } = req.body || {};
    if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
        const token = createToken();
        sessions.set(token, Date.now() + SESSION_TTL_MS);
        return res.json({ success: true, token });
    }
    res.status(401).json({ success: false, error: 'Invalid credentials' });
});

// ── POST /api/submit ────────────────────────────────────────────
app.post('/api/submit', async (req, res) => {
    try {
        const appId = await generateAppId();
        const record = {
            submitted_at: new Date().toISOString(),
            app_id: appId,
            ...req.body
        };

        if (useMongoDb) {
            const result = await collection.insertOne(record);
            record._id = result.insertedId;
        } else {
            const localDb = readDB();
            record.id = localDb.nextId;
            record.app_id = appId;
            localDb.applicants.push(record);
            localDb.nextId++;
            writeDB(localDb);
        }

        res.json({ success: true, appId });
    } catch (err) {
        console.error('Submit error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── GET /api/applicants ─────────────────────────────────────────
app.get('/api/applicants', requireAuth, async (req, res) => {
    try {
        let data;
        if (useMongoDb) {
            data = await collection.find({}).sort({ submitted_at: -1 }).toArray();
            // Normalize _id to id for frontend compatibility
            data = data.map(r => ({ ...r, id: r._id.toString() }));
        } else {
            data = [...readDB().applicants].reverse();
        }
        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── PATCH /api/applicants/:id (Admin Course Setup) ────────────────
app.patch('/api/applicants/:id', requireAuth, async (req, res) => {
    try {
        const { start_date, course_weeks, end_date, proposed_fees } = req.body;
        const updateData = {
            start_date,
            course_weeks: course_weeks ? parseInt(course_weeks, 10) : '',
            end_date,
            proposed_fees
        };

        if (useMongoDb) {
            const { ObjectId } = require('mongodb');
            await collection.updateOne(
                { _id: new ObjectId(req.params.id) },
                { $set: updateData }
            );
        } else {
            const localDb = readDB();
            const idx = localDb.applicants.findIndex(a => a.id.toString() === req.params.id);
            if (idx !== -1) {
                localDb.applicants[idx] = { ...localDb.applicants[idx], ...updateData };
                writeDB(localDb);
            } else {
                return res.status(404).json({ success: false, error: 'Applicant not found' });
            }
        }
        res.json({ success: true });
    } catch (err) {
        console.error('Update error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── DELETE /api/applicants/:id ──────────────────────────────────
app.delete('/api/applicants/:id', requireAuth, async (req, res) => {
    try {
        if (useMongoDb) {
            const { ObjectId } = require('mongodb');
            await collection.deleteOne({ _id: new ObjectId(req.params.id) });
        } else {
            const localDb = readDB();
            const idx = localDb.applicants.findIndex(a => a.id === parseInt(req.params.id));
            if (idx !== -1) localDb.applicants.splice(idx, 1);
            writeDB(localDb);
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── GET /api/export (CSV) ───────────────────────────────────────
app.get('/api/export', requireAuth, async (req, res) => {
    try {
        let data;
        if (useMongoDb) {
            data = await collection.find({}).sort({ submitted_at: -1 }).toArray();
            data = data.map(r => { const d = { ...r }; delete d._id; return d; });
        } else {
            data = readDB().applicants;
        }

        if (!data.length) {
            return res.status(404).json({ success: false, error: 'No data to export' });
        }

        const headers = Object.keys(data[0]);
        const lines = [
            headers.join(','),
            ...data.map(row =>
                headers.map(h => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
            )
        ];
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition',
            `attachment; filename=netsquare_applicants_${Date.now()}.csv`);
        res.send(lines.join('\n'));
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});



// ── Start (Local vs Vercel) ─────────────────────────────────────
if (process.env.VERCEL) {
    // Vercel Serverless Function — export the app directly
    module.exports = app;
} else {
    // Local Development — start an HTTP server
    const server = app.listen(PORT, '0.0.0.0', () => {
        console.log(`\n  NetSquare Internship System is RUNNING!`);
        console.log(`\n   📋 Tablet Form  →  http://localhost:${PORT}`);
        console.log(`   🖥  Dashboard    →  http://localhost:${PORT}/dashboard.html`);
        console.log(`\n   📡 On the company TABLET, open:`);
        console.log(`      http://<this-laptop-IP>:${PORT}`);
        console.log(`      (Run 'ipconfig' in cmd to find your IPv4 address)\n`);
    });

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.log(`\n  Port ${PORT} is already in use.`);
            console.log(`   The server is probably already running!`);
            console.log(`\n  Just open: http://localhost:${PORT}`);
            console.log(`    Dashboard: http://localhost:${PORT}/dashboard.html\n`);
            console.log(`   To stop the existing server: close that terminal or press Ctrl+C there.\n`);
            process.exit(0);
        } else {
            throw err;
        }
    });
}
