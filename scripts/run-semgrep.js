const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

function collectWindowsSemgrepPaths() {
  const dirs = [];
  const bases = [
    path.join(process.env.APPDATA || '', 'Python'),
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Python'),
  ];

  for (const base of bases) {
    if (!fs.existsSync(base)) continue;
    for (const name of fs.readdirSync(base)) {
      const scripts = path.join(base, name, 'Scripts');
      if (fs.existsSync(path.join(scripts, 'semgrep.exe'))) dirs.push(scripts);
    }
  }
  return dirs;
}

const env = { ...process.env };
if (process.platform === 'win32') {
  const extra = collectWindowsSemgrepPaths();
  if (extra.length) {
    env.PATH = [...new Set(extra), env.PATH || ''].join(path.delimiter);
  }
}

const result = spawnSync('semgrep', ['scan', '--config', '.semgrep.yml', '.'], {
  stdio: 'inherit',
  env,
  cwd: root,
  shell: true,
});

if (result.error) {
  console.error('\nSemgrep not found. Install with: pip install semgrep');
  process.exit(1);
}

process.exit(result.status ?? 1);
