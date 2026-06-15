# 安全檔案上傳與存取控制系統

> **投影片用途：** 報告現場用，以 `---` 分隔各頁。圖片路徑同 `rp.md`（`../docs/images/`）。  
> 詳細講稿見同目錄 `rp.md` · 操作步驟見 `use.md`

**資訊工程系 · 安全程式設計 · 期末專題**

Node.js Express · 登入與 RBAC · V1 漏洞版 / V2 修補版

---

## 報告大綱

1. 背景與動機  
2. 開發流程與系統架構  
3. 三類 CWE 漏洞演示  
4. ESLint / Semgrep 靜態分析  
5. V2 修補與現場 Demo  

---

## 專題背景

- 檔案上傳為 Web 常見功能
- 實作不當 → 資料外洩、系統入侵
- **OWASP 高風險項目**

---

## 研究動機

**Vibe Coding** — AI 快速生成 Express 原型

| 優點 | 風險 |
|------|------|
| 開發速度快 | 可能漏掉安全檢查 |
| 適合教學原型 | 密碼、路徑、上傳皆可能出錯 |

**目標：** 開發 → 檢測 → 修補 → 驗證

---

## 開發流程

```
需求描述
    ↓
AI 生成 V1（漏洞版）
    ↓
ESLint ──→ Semgrep
    ↓
漏洞 Demo
    ↓
V2 修補版 ──→ 再測試
```

**Secure SDLC：** 生成 · 審查 · 分析 · 修補

---

## 系統架構

![系統架構](../docs/images/architecture.png)

| 層級 | 元件 |
|------|------|
| Client | 瀏覽器 GUI / curl |
| Server | Express · 登入 · Multer |
| Storage | `uploads/{username}/` |

---

## API 一覽

| 方法 | 路徑 | 說明 |
|------|------|------|
| POST | `/login` | 登入 |
| POST | `/upload` | 上傳（需 Token） |
| GET | `/files` | 列檔 |
| GET | `/download/:filePath` | 下載 |
| DELETE | `/delete/:filePath` | 刪除 |
| GET | `/` | 圖形介面 |

**測試帳號：** alice / bob（一般使用者）· admin（管理員）

---

## 檔案上傳流程

![上傳流程](../docs/images/upload-flow.png)

```
登入 → Token → POST /upload → uploads/{username}/ → GET /files → GET /download
```

---

## 測試帳號與權限

| 帳號 | 密碼 | 角色 | 權限 |
|------|------|------|------|
| alice | alice123 | user | 僅 `uploads/alice/` |
| bob | bob123 | user | 僅 `uploads/bob/` |
| admin | 見 CWE-798 | admin | 管理全部檔案 |

| 版本 | Port | 啟動 |
|------|------|------|
| V1 漏洞版 | 3000 | `npm.cmd run start:v1` |
| V2 修補版 | 3001 | `$env:ADMIN_PASSWORD=...` → `start:v2` |

---

## 三類漏洞總覽

| 漏洞 | CWE | V1 成因 |
|------|-----|---------|
| 任意檔案上傳 | **CWE-434** | Multer 無 `fileFilter` |
| 路徑穿越 | **CWE-22** | `path.join` + 使用者輸入 |
| 硬編碼密鑰 | **CWE-798** | admin 密碼寫在 `USERS` |

---

## CWE-434 · 任意檔案上傳

**攻擊：** alice 上傳 `evil.html`（含 XSS）

```
http://localhost:3000  →  登入 alice  →  上傳 evil.html  →  成功
```

**後果：** 惡意 HTML 寫入 `uploads/alice/`

**V2 修補：** 副檔名白名單 · 2MB 上限 · 重新命名

---

## CWE-22 · 路徑穿越

**情境：** bob 列表看不到 alice 的檔案，但仍可穿越讀取

```
GET /files                    →  看不到 alice-secret.txt
GET /download/../alice/檔名   →  讀到他人私密檔
```

**進階（選用）：** `../../package.json` → 偵察專案結構

**V2 修補：** `basename` + `resolve` + 目錄前綴驗證

---

## CWE-798 · 硬編碼密鑰

**漏洞：** `admin: { password: 'admin-secret-2024', ... }`

| 外洩方式 | 說明 |
|----------|------|
| 公開 GitHub | 最常見（口頭說明） |
| Path Traversal | `package.json` → `server.js`（偵察鏈） |
| Semgrep | 開發階段自動發現 |

**後果：** admin 登入 → `GET /files` 列出**所有人**檔案

**V2 修補：** `process.env.ADMIN_PASSWORD`

---

## 漏洞修補對照

![漏洞修補比較](../docs/images/vuln-compare.png)

| | V1 | V2 |
|---|----|----|
| 上傳 | 無限制 | 白名單 |
| 路徑 | 直接 join | 驗證後存取 |
| 密碼 | 硬編碼 | 環境變數 |

---

## ESLint · 程式品質

```powershell
npm.cmd run lint
```

- 檢查語法、未使用變數
- **無輸出 = 通過**
- ⚠️ 通過 ≠ 安全

---

## Semgrep · 安全掃描

```powershell
pip install semgrep    # 首次
npm.cmd run semgrep
```

![Semgrep 掃描結果](../docs/images/scan-results.png)

| 規則 | CWE |
|------|-----|
| hardcoded-admin-password-v1 | 798 |
| multer-no-filefilter | 434 |
| path-join-user-input | 22 |

**預期：4 findings**（path-join 命中 2 處）

---

## V1 → V2 修補對照

| 項目 | V1 | V2 |
|------|----|----|
| 檔案類型 | 無限制 | `.txt/.pdf/.png/.jpg/.jpeg` |
| 路徑處理 | `path.join` | `basename` + `resolve` |
| 管理員密碼 | USERS 硬編碼 | `ADMIN_PASSWORD` |
| 檔案大小 | 無 | 2 MB |
| Port | 3000 | 3001 |

---

## V2 驗證結果

| 攻擊 | V1 | V2 |
|------|----|----|
| 上傳 `evil.html` | ✅ 成功 | ❌ 拒絕 |
| bob 讀 `../alice/檔名` | ✅ 洩漏 | ❌ Not found |
| bob 讀 `../../package.json` | ✅ 洩漏 | ❌ Not found |
| 上傳 `test-demo.txt` | ✅ | ✅ |

---

## Secure SDLC

| 階段 | 本專題 |
|------|--------|
| 需求 | 登入 · RBAC · 檔案 API |
| 實作 | Vibe Coding → V1 |
| 測試 | GUI + curl 攻擊演示 |
| 分析 | ESLint + Semgrep |
| 修補 | V2 + 回歸測試 |

**AI 加速實作 · SAST 與審查不可省略**

---

## 現場 Demo 流程（約 3 分鐘）

| # | 操作 |
|---|------|
| 1 | `npm.cmd run start:v1` → http://localhost:3000 |
| 2 | alice / bob 登入上傳 → **檔案隔離** |
| 3 | 上傳 `evil.html` → **CWE-434** |
| 4 | bob curl 讀 alice 檔案 → **CWE-22** |
| 5 | `npm.cmd run semgrep` → **掃描命中** |
| 6 | admin 登入 → 列出全部檔案 → **CWE-798** |
| 7 | 啟動 V2 → 重複攻擊 → **全部被擋** |

---

## 專題成果

- ✅ V1 / V2 雙版本可執行專案  
- ✅ REST API + 圖形介面  
- ✅ ESLint + Semgrep 設定  
- ✅ 三類 CWE 攻擊與修補驗證  
- ✅ 完整文件（README · use.md · rp.md）  

---

## 研究限制

- 本機單機教學原型
- 未實作 HTTPS · bcrypt · JWT
- Semgrep 規則為教學用

---

## 結論

1. **Vibe Coding** 可加速原型，不能取代安全審查  
2. **ESLint** 管品質 · **Semgrep** 管弱點  
3. 最小修補即可顯著降低三類風險  
4. **所有輸入皆不可信**

---

## 謝謝聆聽

**歡迎提問**

| 資源 | 路徑 |
|------|------|
| 操作指南 | `use.md` |
| 完整講稿 | `presentation/rp.md` |
| 漏洞版 | http://localhost:3000 |
| 修補版 | http://localhost:3001 |
