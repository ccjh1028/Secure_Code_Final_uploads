# Demo 測試指南

本文件說明如何測試「安全檔案上傳與存取控制系統」，包含圖形介面操作、命令列漏洞展示、靜態分析與修補版驗證。

> **Windows PowerShell 使用者：** 請使用 `npm.cmd` 而非 `npm`（詳見 [常見問題](#常見問題)）。

---

## 目錄

1. [快速開始](#一快速開始)
2. [系統概覽](#二系統概覽)
3. [圖形介面操作](#三圖形介面操作)
4. [命令列測試（curl）](#四命令列測試curl)
5. [漏洞展示（口試重點）](#五漏洞展示口試重點)
6. [靜態分析](#六靜態分析)
7. [修補版驗證（V2）](#七修補版驗證v2)
8. [口試 Demo 腳本](#八口試-demo-腳本)
9. [常見問題](#常見問題)
10. [附錄](#附錄)

---

## 一、快速開始

### 1.1 進入專案並安裝

```powershell
cd "c:\Users\ccjh1\OneDrive - 逢甲大學\桌面\servise_rp\secure-file-upload"
npm.cmd install
node --version    # 需 ≥ 18
```

| 指令 | 說明 |
|------|------|
| `cd` | 切換到專案目錄 |
| `npm.cmd install` | 安裝 Express、Multer 等依賴（只需執行一次） |
| `node --version` | 確認 Node.js 版本 |

### 1.2 啟動伺服器

**V1 漏洞版（Port 3000）：**

```powershell
npm.cmd run start:v1
```

**V2 修補版（Port 3001）：**

```powershell
$env:ADMIN_PASSWORD = "demo-secure-admin-2024"
npm.cmd run start:v2
```

| 版本 | 啟動指令 | 網址 |
|------|----------|------|
| V1 | `npm.cmd run start:v1` | http://localhost:3000 |
| V2 | 先設定 `ADMIN_PASSWORD`，再 `npm.cmd run start:v2` | http://localhost:3001 |

### 1.3 測試帳號

| 帳號 | 密碼 | 角色 | 權限 |
|------|------|------|------|
| alice | alice123 | 一般使用者 | 僅管理自己的檔案（`uploads/alice/`） |
| bob | bob123 | 一般使用者 | 僅管理自己的檔案（`uploads/bob/`） |
| admin | V1：原始碼外洩後取得（見 §5.3）；V2：`ADMIN_PASSWORD` | 管理員 | 管理所有使用者檔案 |

啟動後**保持終端機開啟**；按 `Ctrl+C` 可停止伺服器。

> 同時只需跑一個版本。測完 V1 再停掉、改啟 V2。

---

## 二、系統概覽

![系統架構](docs/images/architecture.png)

| 元件 | 說明 |
|------|------|
| Express | HTTP 伺服器與 REST 路由 |
| Multer | 解析 multipart 上傳 |
| `uploads/{username}/` | 各使用者獨立檔案目錄 |
| `public/` | 圖形操作介面（含登入） |

### API 一覽

| 方法 | 路徑 | 說明 |
|------|------|------|
| POST | `/login` | 登入（`username`, `password`） |
| POST | `/logout` | 登出（需 Bearer Token） |
| GET | `/me` | 目前使用者資訊 |
| POST | `/upload` | 上傳至自己的目錄（需登入） |
| GET | `/files` | 列檔（使用者看自己；管理員看全部） |
| GET | `/download/:filePath` | 下載（管理員：`owner/filename`） |
| DELETE | `/delete/:filePath` | 刪除（同上） |
| GET | `/` | 圖形操作介面 |

### 上傳流程

![上傳流程](docs/images/upload-flow.png)

1. 使用者登入取得 Token
2. POST 提交 `file` 欄位
3. Multer 寫入 `uploads/{username}/`
4. `/files` 回傳可存取檔案列表

---

## 三、圖形介面操作

**推薦日常使用。** 啟動伺服器後開啟瀏覽器，**先登入**再操作檔案。

| 版本 | 網址 |
|------|------|
| V1 | http://localhost:3000 |
| V2 | http://localhost:3001 |

| 步驟 | 操作 |
|------|------|
| 登入 | 輸入帳號密碼 → 按「登入」 |
| 上傳 | 選擇檔案 → 按「上傳」（存至自己的目錄） |
| 列表 | 一般使用者只看自己的檔案；管理員看全部 |
| 下載／刪除 | 檔案列右側按鈕（僅能操作有權限的檔案） |
| 登出 | 右上角「登出」 |

**建議 Demo 流程：**

1. 以 **alice** 登入 → 上傳 `test-demo.txt`
2. 登出，以 **bob** 登入 → 上傳另一檔案（列表應不同，展示檔案隔離）
3. 執行 Semgrep（見 [六、靜態分析](#六靜態分析)）→ 以 **admin** 登入展示管理員可見全部檔案（CWE-798 提權後果）

**V2 上傳限制：** 僅允許 `.txt` `.pdf` `.png` `.jpg` `.jpeg`，上限 2MB。

---

## 四、命令列測試（curl）

供理解 API 原理與口試展示使用。需另開**第二個終端機**，伺服器在背景持續運行。

### 4.1 登入並取得 Token

PowerShell 下建議用 JSON 檔避免跳脫字元問題：

```powershell
Set-Content -Path login.json -Value '{"username":"alice","password":"alice123"}' -Encoding utf8
curl.exe -X POST http://localhost:3000/login -H "Content-Type: application/json" --data-binary "@login.json"
```

回應含 `token` 欄位，後續請求帶 `Authorization: Bearer <token>`。

### 4.2 正常功能（需替換 YOUR_TOKEN）

```powershell
"Hello demo" | Out-File -Encoding utf8 test-demo.txt

curl.exe -F "file=@test-demo.txt" http://localhost:3000/upload -H "Authorization: Bearer YOUR_TOKEN"

curl.exe http://localhost:3000/files -H "Authorization: Bearer YOUR_TOKEN"

curl.exe http://localhost:3000/download/test-demo.txt -H "Authorization: Bearer YOUR_TOKEN" -o test-demo.txt
```

| 指令 | 說明 |
|------|------|
| `curl.exe -F "file=@檔名"` | multipart POST 上傳 |
| `curl.exe http://.../files` | GET 取得 JSON 檔案列表 |
| `curl.exe -O http://.../download/檔名` | GET 下載並存為本機檔案 |

### 4.3 瀏覽器操作

根路徑 `http://localhost:3000/` 為登入與圖形介面，需先登入後才能上傳／管理檔案。

---

## 五、漏洞展示（口試重點）

![漏洞修補比較](docs/images/vuln-compare.png)

以下需在 **V1** 上執行。Path Traversal 等進階攻擊僅能透過 curl 展示。

### 5.1 任意檔案上傳 — CWE-434

以 alice 登入後（圖形介面或 curl）上傳 `evil.html`：

```powershell
"<script>alert('xss')</script>" | Out-File -Encoding utf8 evil.html
curl.exe -F "file=@evil.html" http://localhost:3000/upload -H "Authorization: Bearer YOUR_TOKEN"
```

**重點：** V1 未限制副檔名，惡意 HTML 可寫入 `uploads/alice/`。

### 5.2 路徑穿越 — CWE-22

**主推：跨使用者讀檔（bob 讀 alice 私密檔）**

```powershell
# alice 上傳私密檔
Set-Content -Path login.json -Value '{"username":"alice","password":"alice123"}' -Encoding utf8
curl.exe -s -X POST http://localhost:3000/login -H "Content-Type: application/json" --data-binary "@login.json"
"alice private data" | Out-File -Encoding utf8 alice-secret.txt
curl.exe -F "file=@alice-secret.txt" http://localhost:3000/upload -H "Authorization: Bearer ALICE_TOKEN"

# bob 列表看不到 alice 的檔，但可用 Path Traversal 讀取
Set-Content -Path login.json -Value '{"username":"bob","password":"bob123"}' -Encoding utf8
curl.exe -s -X POST http://localhost:3000/login -H "Content-Type: application/json" --data-binary "@login.json"
curl.exe "http://localhost:3000/download/..%2Falice%2Falice-secret.txt" -H "Authorization: Bearer BOB_TOKEN"
```

**選用：讀取專案根目錄 `package.json`**

```powershell
curl.exe "http://localhost:3000/download/..%2F..%2Fpackage.json" -H "Authorization: Bearer BOB_TOKEN"
```

**重點：** 有登入與目錄隔離不代表安全；下載路由未驗證路徑時，`../` 可繞過存取控制。

### 5.3 硬編碼密鑰 — CWE-798

**方案 A（口試主推）：Semgrep + 提權後果**

1. 口頭說明：若原始碼公開（如 GitHub），攻擊者可在 `USERS` 找到硬編碼 admin 密碼
2. 執行 `npm.cmd run semgrep`，指出 `hardcoded-admin-password-v1` 命中
3. 以 admin 登入（密碼視為已從外洩原始碼取得）→ `GET /files` 可見所有使用者檔案

```powershell
Set-Content -Path login.json -Value '{"username":"admin","password":"admin-secret-2024"}' -Encoding utf8
curl.exe -s -X POST http://localhost:3000/login -H "Content-Type: application/json" --data-binary "@login.json"
curl.exe http://localhost:3000/files -H "Authorization: Bearer ADMIN_TOKEN"
```

**方案 B（進階，可與 CWE-22 串鏈）：** bob 先讀 `package.json` 得知 `server.js` 路徑 → 再讀 `server.js` 取得密碼 → admin 登入。詳見 `presentation/rp.md` §11。

**重點：** 漏洞在**憑證寫死在原始碼**；登入介面本身不會洩漏密碼。

---

## 六、靜態分析

不需伺服器運行，任意終端機皆可執行。

### ESLint（程式品質）

```powershell
npm.cmd run lint
```

無輸出 = 通過（不代表沒有安全漏洞）。

### Semgrep（安全弱點）

```powershell
pip install semgrep          # 首次安裝
npm.cmd run semgrep          # 執行掃描（Windows 已內建 PATH 處理）
```

> `npm.cmd run semgrep` 會透過 `scripts/run-semgrep.js` 自動尋找 pip 安裝的 semgrep，通常不需手動設定 PATH。

![掃描結果示意](docs/images/scan-results.png)

**預期 4 項 findings：**

| 規則 | 位置 | CWE |
|------|------|-----|
| hardcoded-admin-password-v1 | server.js USERS | CWE-798 |
| multer-no-filefilter | server.js | CWE-434 |
| path-join-user-input | server.js download/delete | CWE-22 |

---

## 七、修補版驗證（V2）

1. 終端機 A：`Ctrl+C` 停 V1
2. 設定 Token 並啟動 V2：

```powershell
$env:ADMIN_PASSWORD = "demo-secure-admin-2024"
npm.cmd run start:v2
```

3. 以 bob 登入重複攻擊；再以 admin 登入驗證管理功能。

```powershell
curl.exe -F "file=@evil.html" http://localhost:3001/upload
curl.exe "http://localhost:3001/download/..%2Fpackage.json"
curl.exe -F "file=@test-demo.txt" http://localhost:3001/upload
```

| 測試 | V1 結果 | V2 結果 |
|------|---------|---------|
| 上傳 `evil.html` | 成功 | 拒絕（副檔名白名單） |
| 下載 `../package.json` | 洩漏內容 | `Not found` |
| 上傳 `test-demo.txt` | 成功 | 成功 |

---

## 八、口試 Demo 腳本

| 時間 | 內容 | 方式 |
|------|------|------|
| 0:00 | 架構與 API 說明 | 簡報 / 架構圖 |
| 0:30 | 環境啟動 | `npm.cmd install` → `start:v1` |
| 1:00 | alice／bob 登入上傳 | **圖形介面**（檔案隔離） |
| 2:30 | 三項漏洞 | 圖形介面（CWE-434）+ curl（CWE-22 跨使用者）+ Semgrep + admin 提權（CWE-798） |
| 5:00 | ESLint + Semgrep | `npm.cmd run lint`（無輸出=通過）→ `npm.cmd run semgrep` |
| 6:30 | V2 修補驗證 | 停 V1 → 啟 V2 → 同攻擊被阻擋 |
| 8:00 | 修補前後對照 | 總結 |

---

## 常見問題

**Q：`npm install` 出現 `running scripts is disabled`？**  
A：PowerShell 執行原則限制。改用 `npm.cmd`，或改用 CMD，或執行 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`。

**Q：`EADDRINUSE: address already in use :::3000`？**  
A：Port 已被占用（可能已有伺服器在跑）。若 `http://localhost:3000` 仍可用，直接使用即可；否則關閉舊的 Node 視窗（`Ctrl+C`）或執行 `taskkill /IM node.exe /F` 後重啟。

**Q：開啟 http://localhost:3000 顯示 `Cannot GET /`？**  
A：請重新啟動 `npm.cmd run start:v1`（新版已含圖形介面）。正常應顯示操作頁面。

**Q：`curl` 連不上？**  
A：確認伺服器終端機仍在執行，且 Port 正確（V1=3000、V2=3001）。

**Q：Semgrep 找不到指令？**  
A：執行 `pip install semgrep`，再跑 `npm.cmd run semgrep`。若仍失敗，確認 Python Scripts 目錄存在 `semgrep.exe`。

**Q：為何 V1 / V2 使用不同 Port？**  
A：方便分次展示；同時間只需跑一個版本。

**Q：Path Traversal 在 Linux 上相同嗎？**  
A：原理相同，未驗證路徑拼接在 Unix 環境同樣危險。

---

## 附錄

### A. 指令速查

| 指令 | 說明 |
|------|------|
| `npm.cmd install` | 安裝依賴 |
| `npm.cmd run start:v1` | 啟動漏洞版（3000） |
| `npm.cmd run start:v2` | 啟動修補版（3001，需 ADMIN_PASSWORD） |
| `npm.cmd run lint` | ESLint 程式品質檢查 |
| `npm.cmd run semgrep` | Semgrep 安全弱點掃描 |
| `$env:ADMIN_PASSWORD = "..."` | 設定 V2 管理員密碼 |
| `curl.exe -X POST .../login -d "{...}"` | 登入取得 Token |
| `curl.exe -H "Authorization: Bearer TOKEN" ...` | 帶 Token 呼叫 API |

### B. 自主學習檢核

- [ ] 說明三種漏洞的成因與 CWE 編號
- [ ] 以 alice／bob 登入，說明檔案隔離與管理員權限差異
- [ ] 用 curl 展示 Path Traversal
- [ ] 解讀 Semgrep 報告並指出對應程式碼
- [ ] 說明 V2 的三項修補措施
- [ ] 描述 Vibe Coding + 靜態分析的安全開發流程
