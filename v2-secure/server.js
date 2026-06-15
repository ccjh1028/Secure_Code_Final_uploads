/**
 * 第二版（修補版）— 安全檔案上傳與存取控制系統
 */
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = 3001;
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// 修補3：管理員密碼從環境變數讀取
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) {
  console.error('請設定環境變數 ADMIN_PASSWORD');
  process.exit(1);
}

const USERS = {
  alice: { password: 'alice123', role: 'user' },
  bob: { password: 'bob123', role: 'user' },
  admin: { password: ADMIN_PASSWORD, role: 'admin' },
};

const ALLOWED_EXT = new Set(['.txt', '.pdf', '.png', '.jpg', '.jpeg']);
const sessions = new Map();

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function userDir(username) {
  const dir = path.join(UPLOAD_DIR, username);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeFilename(name) {
  const base = path.basename(name);
  const ext = path.extname(base).toLowerCase();
  if (!ALLOWED_EXT.has(ext)) return null;
  return `${Date.now()}-${base.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
}

// 修補2：路徑驗證 + 存取控制
function resolveFilePath(user, filePath) {
  const parts = String(filePath).split('/').filter(Boolean);
  let owner;
  let name;

  if (user.role === 'admin' && parts.length === 2) {
    owner = path.basename(parts[0]);
    name = path.basename(parts[1]);
  } else if (parts.length === 1) {
    owner = user.username;
    name = path.basename(parts[0]);
  } else {
    return null;
  }

  if (user.role !== 'admin' && owner !== user.username) return null;

  const resolved = path.resolve(UPLOAD_DIR, owner, name);
  const ownerDir = path.resolve(UPLOAD_DIR, owner);
  if (!resolved.startsWith(ownerDir + path.sep)) return null;
  return resolved;
}

const storage = multer.diskStorage({
  destination: (req, _file, cb) => cb(null, userDir(req.user.username)),
  filename: (_req, file, cb) => {
    const name = safeFilename(file.originalname);
    if (!name) return cb(new Error('File type not allowed'));
    cb(null, name);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, ALLOWED_EXT.has(ext));
  },
});

app.use(express.json());
app.use(express.static(PUBLIC_DIR));

app.get('/', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.headers['x-auth-token'];
  const session = token && sessions.get(token);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  req.user = session;
  next();
}

function listFiles(user) {
  if (user.role === 'admin') {
    const files = [];
    for (const owner of fs.readdirSync(UPLOAD_DIR)) {
      const dir = path.join(UPLOAD_DIR, owner);
      if (!fs.statSync(dir).isDirectory()) continue;
      for (const name of fs.readdirSync(dir)) {
        files.push({ owner, name, path: `${owner}/${name}` });
      }
    }
    return files;
  }
  const dir = userDir(user.username);
  return fs.readdirSync(dir).map((name) => ({
    owner: user.username,
    name,
    path: name,
  }));
}

app.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const account = USERS[username];
  if (!account || account.password !== password) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { username, role: account.role });
  res.json({ token, user: { username, role: account.role } });
});

app.post('/logout', requireAuth, (req, res) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.headers['x-auth-token'];
  sessions.delete(token);
  res.json({ message: 'Logged out' });
});

app.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.post('/upload', requireAuth, (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    res.json({ message: 'Upload OK', filename: req.file.filename });
  });
});

app.get('/files', requireAuth, (req, res) => {
  res.json({ files: listFiles(req.user) });
});

app.get('/download/:filePath(*)', requireAuth, (req, res) => {
  const full = resolveFilePath(req.user, req.params.filePath);
  if (!full || !fs.existsSync(full)) return res.status(404).json({ error: 'Not found' });
  res.download(full);
});

app.delete('/delete/:filePath(*)', requireAuth, (req, res) => {
  const full = resolveFilePath(req.user, req.params.filePath);
  if (!full || !fs.existsSync(full)) return res.status(404).json({ error: 'Not found' });
  fs.unlinkSync(full);
  res.json({ message: 'Deleted', path: req.params.filePath });
});

app.listen(PORT, () => {
  console.log(`[V2 修補版] http://localhost:${PORT}`);
  console.log(`[圖形介面]  http://localhost:${PORT}/`);
  console.log('[測試帳號] alice/alice123, bob/bob123, admin 密碼為 ADMIN_PASSWORD');
});
