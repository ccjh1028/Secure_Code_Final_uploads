/**
 * 第一版（故意保留漏洞）— 安全檔案上傳與存取控制系統
 * 漏洞：Arbitrary File Upload / Path Traversal / Hardcoded Secret
 */
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = 3000;
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// [漏洞3] Hardcoded Secret — CWE-798（含管理員密碼寫死在原始碼）
const USERS = {
  alice: { password: 'alice123', role: 'user' },
  bob: { password: 'bob123', role: 'user' },
  admin: { password: 'admin-secret-2024', role: 'admin' },
};

const sessions = new Map();

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function userDir(username) {
  const dir = path.join(UPLOAD_DIR, username);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// [漏洞1] 無副檔名驗證 — CWE-434
const storage = multer.diskStorage({
  destination: (req, _file, cb) => cb(null, userDir(req.user.username)),
  filename: (_req, file, cb) => cb(null, file.originalname),
});
const upload = multer({ storage });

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

app.post('/upload', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({ message: 'Upload OK', filename: req.file.filename });
});

app.get('/files', requireAuth, (req, res) => {
  res.json({ files: listFiles(req.user) });
});

// [漏洞2] Path Traversal — CWE-22
app.get('/download/:filePath(*)', requireAuth, (req, res) => {
  const filePath = req.params.filePath;
  const base = req.user.role === 'admin' ? UPLOAD_DIR : userDir(req.user.username);
  const full = path.join(base, filePath);
  if (!fs.existsSync(full)) return res.status(404).json({ error: 'Not found' });
  res.download(full);
});

app.delete('/delete/:filePath(*)', requireAuth, (req, res) => {
  const filePath = req.params.filePath;
  const base = req.user.role === 'admin' ? UPLOAD_DIR : userDir(req.user.username);
  const full = path.join(base, filePath);
  if (!fs.existsSync(full)) return res.status(404).json({ error: 'Not found' });
  fs.unlinkSync(full);
  res.json({ message: 'Deleted', path: filePath });
});

app.listen(PORT, () => {
  console.log(`[V1 漏洞版] http://localhost:${PORT}`);
  console.log(`[圖形介面]  http://localhost:${PORT}/`);
  console.log('[測試帳號] alice/alice123, bob/bob123');
});
