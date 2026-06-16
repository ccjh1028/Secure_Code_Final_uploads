# 安全檔案上傳與存取控制系統

https://canva.link/nmpx1pacog61msz

資訊工程系「安全程式設計」期末專題 — 以 Node.js Express 展示 AI 輔助開發、ESLint 與 Semgrep 靜態分析流程。

## 專案目錄結構

```
secure-file-upload/
├── public/index.html         # 圖形化操作介面
├── v1-vulnerable/server.js   # 第一版（故意保留漏洞）
├── v2-secure/server.js       # 第二版（修補版）
├── uploads/                  # 檔案儲存目錄
├── eslint.config.js          # ESLint 設定
├── .semgrep.yml              # Semgrep 自訂規則
├── scripts/run-semgrep.js    # Semgrep 啟動腳本（Windows 相容）
├── package.json
├── README.md                 # 本文件
└── use.md                    # Demo 測試指南（含圖片）
```

## 快速開始

詳細的逐步操作與**每條指令的意義**，請參閱 **[use.md](./use.md)**。

**Windows PowerShell**（若 `npm` 被執行原則擋下，請使用 `npm.cmd`）：

```powershell
cd secure-file-upload
npm.cmd install
npm.cmd run start:v1    # 漏洞版 → http://localhost:3000
```

啟動後在瀏覽器開啟 **http://localhost:3000** 即可使用圖形介面上傳／下載／刪除檔案。

修補版需先設定環境變數：

```powershell
$env:ADMIN_PASSWORD = "your-secure-admin-password"
npm.cmd run start:v2    # 修補版 → http://localhost:3001
```

瀏覽器開啟 **http://localhost:3001** 使用圖形介面。

**Linux / macOS / CMD** 可直接使用 `npm`：

```bash
cd secure-file-upload
npm install
npm run start:v1
npm run start:v2
```

### 測試流程摘要

| 步驟 | 終端機 | 指令 | 目的 |
|------|--------|------|------|
| 1 | A 或 B | `cd secure-file-upload` | 進入專案目錄 |
| 2 | A 或 B | `npm.cmd install` | 安裝依賴套件 |
| 3 | A | `npm.cmd run start:v1` | 啟動漏洞版（保持開啟） |
| 4 | B | `curl.exe -F "file=@test-demo.txt" ...` | 測試上傳 / 列表 / 下載 |
| 5 | B | 漏洞攻擊 curl 指令 | 展示 CWE-434 / 22 / 798 |
| 6 | 任意 | `npm.cmd run lint` / `npm.cmd run semgrep` | 靜態分析 |
| 7 | A | `Ctrl+C` → 設定 ADMIN_PASSWORD → `start:v2` | 啟動修補版並驗證 |

## 測試帳號

| 帳號 | 密碼 | 角色 | 權限 |
|------|------|------|------|
| alice | alice123 | 一般使用者 | 僅管理 `uploads/alice/` 內檔案 |
| bob | bob123 | 一般使用者 | 僅管理 `uploads/bob/` 內檔案 |
| admin | V1：原始碼外洩後取得；V2：`ADMIN_PASSWORD` 環境變數 | 管理員 | 管理所有使用者檔案 |

## API 一覽

| 方法 | 路徑 | 說明 |
|------|------|------|
| POST | `/login` | 登入（body: `username`, `password`） |
| POST | `/logout` | 登出（需 Bearer Token） |
| GET | `/me` | 取得目前使用者資訊 |
| POST | `/upload` | 上傳檔案至自己的目錄（需登入） |
| GET | `/files` | 列出檔案（使用者看自己；管理員看全部） |
| GET | `/download/:filePath` | 下載檔案（管理員格式：`owner/filename`） |
| DELETE | `/delete/:filePath` | 刪除檔案（同上） |

### PowerShell 常見錯誤

若出現 `npm.ps1 cannot be loaded because running scripts is disabled`：

| 解法 | 指令 |
|------|------|
| 建議 | 改用 `npm.cmd install`、`npm.cmd run ...` |
| 替代 | 改用「命令提示字元（CMD）」執行 `npm` |
| 永久修正 | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |

---

## 漏洞說明（第一版）

### 1. Arbitrary File Upload（任意檔案上傳）

| 項目 | 內容 |
|------|------|
| **CWE** | [CWE-434](https://cwe.mitre.org/data/definitions/434.html) — Unrestricted Upload of File with Dangerous Type |
| **說明** | 未限制副檔名與 MIME，攻擊者可上傳 `.html`、`.js`、`.php` 等可執行或惡意內容 |
| **攻擊範例** | `curl -F "file=@shell.html" http://localhost:3000/upload` |
| **修補方式** | 白名單副檔名、`fileFilter`、檔案大小限制、重新命名上傳檔 |

### 2. Path Traversal（路徑穿越）

| 項目 | 內容 |
|------|------|
| **CWE** | [CWE-22](https://cwe.mitre.org/data/definitions/22.html) — Improper Limitation of a Pathname to a Restricted Directory |
| **說明** | `filePath` 直接拼接路徑，可用 `../` 讀取其他使用者或上層目錄檔案 |
| **攻擊範例** | 以 bob 登入後請求 `/download/../../package.json` |
| **修補方式** | `path.basename()` + `path.resolve()` 並驗證路徑仍在允許目錄內 |

### 3. Hardcoded Secret（硬編碼密鑰）

| 項目 | 內容 |
|------|------|
| **CWE** | [CWE-798](https://cwe.mitre.org/data/definitions/798.html) — Use of Hard-coded Credentials |
| **說明** | 管理員帳號密碼寫死在 `USERS` 物件中；原始碼或 Git 外洩後可被取得 |
| **攻擊範例** | 原始碼外洩後登入 admin；或 Semgrep 掃描發現硬編碼密碼 |
| **修補方式** | 管理員密碼改用 `process.env.ADMIN_PASSWORD`，部署時由環境注入 |

---

## ESLint 程式碼檢查

```powershell
npm.cmd run lint
```

ESLint 可偵測語法錯誤、未使用變數等程式品質問題，作為開發階段的第一道檢查。

## Semgrep 靜態分析

安裝 Semgrep（若尚未安裝）：

```bash
pip install semgrep
```

執行掃描：

```powershell
npm.cmd run semgrep
```

`.semgrep.yml` 含三條自訂規則，分別對應硬編碼密鑰、路徑穿越與任意檔案上傳模式。首次使用請先 `pip install semgrep`；Windows 可透過 `scripts/run-semgrep.js` 自動處理 PATH。

## 修補前後比較

| 項目 | V1 漏洞版 | V2 修補版 |
|------|-----------|-----------|
| 檔案類型 | 無限制 | 白名單 `.txt/.pdf/.png/.jpg` |
| 路徑處理 | 直接 join | basename + resolve 驗證 |
| 管理員密碼 | 硬編碼於 USERS | 環境變數 ADMIN_PASSWORD |
| 存取控制 | 登入後依角色隔離目錄 | 登入 + 嚴格路徑與擁有者驗證 |
| 檔案大小 | 無限制 | 2 MB |

## 授權

MIT License — 僅供教學與期末專題展示使用。
