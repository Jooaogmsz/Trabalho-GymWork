const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: '*' }));
app.use(express.json());

// ---------- PERFIL (arquivo JSON local) ----------
const DB_PATH = path.join(__dirname, 'db.json');

const DEFAULT_DB = {
  profile: { id: 1, name: 'João Silva', email: 'joao@email.com', age: 24, weight: 78, height: 178, goal: 'Hipertrofia', memberSince: 'junho de 2025' }
};

function loadDB() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2));
    }
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch {
    return JSON.parse(JSON.stringify(DEFAULT_DB));
  }
}

function saveDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

// ---------- TREINOS (Google Sheets via Apps Script) ----------
const SHEETS_URL = process.env.SHEETS_URL || '';

async function sheets(action, data = {}) {
  if (!SHEETS_URL) throw new Error('SHEETS_URL não configurada no servidor.');
  const r = await fetch(SHEETS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...data, action }),
    redirect: 'follow'
  });
  return r.json();
}

const handle = (action) => async (req, res) => {
  try {
    const out = await sheets(action, req.body || {});
    if (out && out.error) return res.status(400).json(out);
    console.log(`[${action.toUpperCase()}] ok`);
    res.json(out);
  } catch (e) {
    console.error(`[${action}]`, e);
    res.status(500).json({ error: 'Falha ao acessar a planilha.' });
  }
};

app.post('/api/workouts/read', handle('read'));
app.get('/api/workouts/read', handle('read'));
app.post('/api/workouts/create', handle('create'));
app.post('/api/workouts/update', handle('update'));
app.post('/api/workouts/delete', handle('delete'));

// ---------- PERFIL ----------
app.get('/api/profile', (req, res) => {
  const db = loadDB();
  res.json(db.profile);
});

// o app pode chamar o perfil por POST, então aceitamos os dois métodos
app.post('/api/profile', (req, res) => {
  const db = loadDB();
  res.json(db.profile);
});

app.post('/api/profile/update', (req, res) => {
  const { name, email, age, weight, height, goal } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'Nome e E-mail obrigatórios.' });
  const db = loadDB();
  db.profile = { ...db.profile, name, email, age: age || null, weight: weight || null, height: height || null, goal: goal || '' };
  saveDB(db);
  console.log('[PROFILE] Perfil atualizado');
  res.json({ success: true });
});

// ---------- STATUS ----------
app.get('/', (req, res) => {
  res.json({ status: 'GymWork API funcionando!', version: '1.0' });
});

app.listen(PORT, () => {
  console.log(`Servidor GymWork rodando na porta ${PORT}`);
  loadDB();
  console.log('Perfil inicializado. Treinos são salvos no Google Sheets.');
});
