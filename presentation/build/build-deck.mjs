import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { Presentation, PresentationFile } = await import("@oai/artifact-tool");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, "..");
const PREVIEW_DIR = path.join(__dirname, "..", "..", "tmp", "slides", "preview");

const W = 1280;
const H = 720;
const FONT_TITLE = "Microsoft JhengHei";
const FONT_BODY = "Microsoft JhengHei";
const C = {
  bg: "#0F172A",
  panel: "#1E293B",
  accent: "#06B6D4",
  accent2: "#38BDF8",
  text: "#F8FAFC",
  muted: "#94A3B8",
  red: "#EF4444",
  green: "#22C55E",
};

const SLIDES = [
  {
    title: "安全檔案上傳與存取控制系統",
    subtitle: "資訊工程系 · 安全程式設計期末專題報告",
    bullets: ["Vibe Coding 輔助開發", "ESLint + Semgrep 靜態分析", "漏洞展示與修補"],
    notes: "各位教授、同學大家好。本專題以 Node.js Express 建構檔案上傳 API，示範 AI 輔助開發與靜態安全分析流程。",
  },
  {
    title: "專題背景",
    bullets: [
      "Web 應用普遍提供檔案上傳功能",
      "實作不當易導致資料外洩與系統入侵",
      "OWASP 將不安全上傳列為高風險項目",
    ],
    body: "企業與學術系統皆需安全的檔案管理機制。本專題以最小可行原型，聚焦上傳、列表、下載、刪除四項核心操作。",
    notes: "說明為何檔案上傳是安全課程的經典題目，連結 OWASP Top 10 中與檔案相關的風險。",
  },
  {
    title: "研究動機",
    bullets: [
      "傳統開發難以及時發現安全缺陷",
      "AI 輔助開發（Vibe Coding）提升效率但可能引入漏洞",
      "需結合自動化靜態分析驗證程式安全性",
    ],
    body: "本研究探討：如何在快速開發下，仍維持可稽核、可展示、可修補的安全流程。",
    notes: "強調期末專題目標不是做出複雜系統，而是完整演示安全開發生命週期。",
  },
  {
    title: "Vibe Coding 介紹",
    bullets: [
      "以自然語言描述需求，由 AI 生成程式骨架",
      "開發者負責審查、測試與安全把關",
      "適合原型開發與教學展示",
    ],
    body: "Vibe Coding 並非取代工程師，而是加速迭代；安全責任仍在人類審查與工具驗證。",
    notes: "可提及本專題使用 Cursor / Copilot 等工具完成 Express 骨架，再人工植入與修補漏洞。",
  },
  {
    title: "AI 輔助開發流程",
    bullets: [
      "① 需求描述 → AI 生成 Express + Multer 骨架",
      "② 人工審查 API 與目錄結構",
      "③ ESLint 檢查程式品質",
      "④ Semgrep 掃描安全模式",
      "⑤ 修補並重測",
    ],
    body: "形成「生成 → 審查 → 分析 → 修補」的閉環，符合 Secure SDLC 精神。",
    notes: "配合流程圖手勢說明各階段產出物：原始碼、Lint 報告、Semgrep 報告、修補版。",
  },
  {
    title: "系統架構",
    bullets: [
      "Client：curl / Postman / 前端表單",
      "Server：Express REST API（Port 3000/3001）",
      "Multer：解析 multipart 上傳",
      "Storage：uploads/ 本機目錄",
    ],
    body: "架構刻意精簡，方便口試現場操作與靜態分析工具掃描。",
    notes: "指出 v1 與 v2 共用 uploads 目錄，僅邏輯層不同，便於前後對照。",
  },
  {
    title: "API 設計",
    bullets: [
      "POST /upload — 上傳檔案（field: file）",
      "GET /files — 列出 uploads 內檔案",
      "GET /download/:filename — 下載指定檔",
      "DELETE /delete/:filename — 刪除（需 x-admin-token）",
    ],
    body: "四支 API 涵蓋 CRUD 中 Create/Read/Delete，足夠展示存取控制議題。",
    notes: "可現場展示 curl 指令與 JSON 回應格式。",
  },
  {
    title: "檔案上傳流程",
    bullets: [
      "使用者 POST multipart/form-data",
      "Multer diskStorage 寫入 uploads/",
      "回傳 filename 供後續下載",
      "GET /files 同步目錄狀態",
    ],
    body: "V1 保留原始檔名；V2 加入白名單副檔名與重新命名。",
    notes: "說明 multer 的 storage 與 fileFilter 是安全控制關鍵點。",
  },
  {
    title: "安全風險分析",
    bullets: [
      "輸入驗證不足 → 任意檔案上傳",
      "路徑拼接未限制 → 目錄穿越",
      "機密管理不當 → 硬編碼密鑰",
    ],
    body: "第一版故意保留三類典型漏洞，供教學攻擊與工具掃描。",
    notes: "預告接下來三張投影片將分別深入三種漏洞。",
  },
  {
    title: "Arbitrary File Upload",
    bullets: [
      "CWE-434：未限制危險檔案類型",
      "V1 未設定 fileFilter 與副檔名白名單",
      "攻擊：上傳 evil.html 含 XSS 載荷",
    ],
    body: "修補：白名單 .txt/.pdf/.png/.jpg、2MB 上限、安全重新命名。",
    notes: "現場 demo：curl -F file=@evil.html 成功上傳；V2 回傳 File type not allowed。",
  },
  {
    title: "Path Traversal",
    bullets: [
      "CWE-22：路徑未限制在指定目錄",
      "V1 直接 path.join(UPLOAD_DIR, req.params.filename)",
      "攻擊：/download/..%2Fpackage.json 讀取上層檔案",
    ],
    body: "修補：path.basename + path.resolve 並驗證前綴仍在 uploads/ 內。",
    notes: "強調 URL 編碼的 ../ 仍會被解碼，必須在伺服器端驗證。",
  },
  {
    title: "Hardcoded Secret",
    bullets: [
      "CWE-798：原始碼硬編碼 ADMIN_TOKEN",
      "V1：const ADMIN_TOKEN = 'super-secret-admin-2024'",
      "攻擊：閱讀原始碼後偽造 x-admin-token 刪檔",
    ],
    body: "修補：改用 process.env.ADMIN_TOKEN，部署時由環境注入。",
    notes: "連結 Git 洩漏、反編譯等真實場景，說明為何硬編碼是高風險。",
  },
  {
    title: "CWE 說明",
    bullets: [
      "CWE：Common Weakness Enumeration 通用弱點枚舉",
      "提供標準化漏洞分類與編號",
      "本專題對應：CWE-434 / CWE-22 / CWE-798",
    ],
    body: "Semgrep 規則與期末報告皆採 CWE 編號，便於與業界及學術文獻對照。",
    notes: "可簡述 CWE 與 CVE 差異：CWE 是弱點類型，CVE 是具體漏洞實例。",
  },
  {
    title: "ESLint 介紹",
    bullets: [
      "JavaScript 靜態程式碼檢查工具",
      "偵測語法錯誤、未使用變數、潛在 bug",
      "本專題：eslint.config.js + @eslint/js recommended",
    ],
    body: "ESLint 偏重程式品質；安全弱點需搭配 Semgrep 等 SAST 工具。",
    notes: "執行 npm run lint，說明通過代表基本品質 OK，但不代表安全。",
  },
  {
    title: "Semgrep 介紹",
    bullets: [
      "開源靜態應用安全測試（SAST）工具",
      "以 YAML 規則比對 AST 模式",
      "支援自訂 CWE 對應規則",
    ],
    body: "本專題 .semgrep.yml 定義三條規則，精準命中 V1 漏洞程式碼。",
    notes: "說明 Semgrep 比單純 grep 更理解程式結構，可減少誤報。",
  },
  {
    title: "掃描結果分析",
    bullets: [
      "掃描 3 個 JS 檔，命中 4 項 findings",
      "hardcoded-secret-v1 → 第 15 行",
      "multer-no-filefilter → 第 24 行",
      "path-join-user-input → 第 44、51 行",
    ],
    body: "結果與人工 Code Review 一致，驗證靜態分析在教學場景的有效性。",
    notes: "展示終端機 Semgrep 彩色輸出，對照原始碼行號講解。",
  },
  {
    title: "漏洞修補前後比較",
    bullets: [
      "檔案類型：無限制 → 白名單副檔名",
      "路徑處理：直接 join → basename + resolve",
      "密鑰管理：硬編碼 → 環境變數",
      "檔案大小：無限制 → 2 MB",
    ],
    body: "V2 在維持 API 介面不變下完成修補，便於差異比對與回歸測試。",
    notes: "展示對照表，強調最小修補原則：只改安全相關邏輯，不過度重構。",
  },
  {
    title: "安全開發生命週期（SDLC）",
    bullets: [
      "需求 → 設計 → 實作 → 測試 → 部署",
      "各階段嵌入安全活動：威脅建模、SAST、滲透測試",
      "本專題聚焦實作後的 SAST 與手動驗證",
    ],
    body: "Vibe Coding 加速實作階段，但 SAST 與 Code Review 不可省略。",
    notes: "可引用 Microsoft SDL 或 OWASP SAMM 作為延伸閱讀。",
  },
  {
    title: "專題成果展示",
    bullets: [
      "可執行之 V1/V2 Express 專案（<300 行）",
      "ESLint + Semgrep 設定與掃描報告",
      "use.md 含完整 Demo 步驟與截圖",
      "三類漏洞攻擊與修補現場可重現",
    ],
    body: "成果符合「易展示、易寫報告、易被工具掃描」之期末需求。",
    notes: "若時間允許，現場操作 30 秒漏洞 demo 加深印象。",
  },
  {
    title: "研究限制",
    bullets: [
      "僅本機單機部署，未涵蓋分散式儲存",
      "未實作 HTTPS、JWT、RBAC 等進階機制",
      "Semgrep 規則為教學用，非完整覆蓋",
    ],
    body: "原型系統目的在教學展示，非 production-ready 產品。",
    notes: "誠實說明限制反而展現對安全議題的理解深度。",
  },
  {
    title: "結論",
    bullets: [
      "AI 輔助開發可加速原型，但不能取代安全審查",
      "ESLint + Semgrep 可有效發現教學用漏洞",
      "最小修補即可顯著降低三類典型風險",
    ],
    body: "安全程式設計的核心是「假設輸入皆不可信，並用工具反覆驗證」。",
    notes: "總結專題貢獻：流程、工具、可重現 demo。",
  },
  {
    title: "未來展望",
    bullets: [
      "整合 ClamAV 病毒掃描與 Content-Type 驗證",
      "導入 OAuth2 / JWT 完整身份驗證",
      "CI/CD 自動執行 Semgrep 與單元測試",
      "部署至 Docker + HTTPS 環境",
    ],
    body: "後續可將本框架擴展為完整 Secure File Gateway 研究。",
    notes: "感謝聆聽，歡迎教授提問。",
  },
];

function addBg(slide) {
  slide.background.fill = C.bg;
}

function addHeader(slide, title, pageNum) {
  slide.shapes.add({
    geometry: "rect",
    position: { left: 0, top: 0, width: W, height: 88 },
    fill: C.panel,
    line: { style: "none" },
  });
  const accent = slide.shapes.add({
    geometry: "rect",
    position: { left: 0, top: 0, width: 8, height: 88 },
    fill: C.accent,
    line: { style: "none" },
  });
  void accent;
  const t = slide.shapes.add({
    geometry: "rect",
    position: { left: 40, top: 16, width: 900, height: 56 },
    fill: { type: "none" },
    line: { style: "none" },
  });
  t.text = title;
  t.text.typeface = FONT_TITLE;
  t.text.fontSize = 32;
  t.text.bold = true;
  t.text.color = C.text;
  t.text.verticalAlignment = "middle";

  const p = slide.shapes.add({
    geometry: "rect",
    position: { left: 1180, top: 24, width: 80, height: 40 },
    fill: { type: "none" },
    line: { style: "none" },
  });
  p.text = String(pageNum);
  p.text.typeface = FONT_BODY;
  p.text.fontSize = 18;
  p.text.color = C.muted;
  p.text.alignment = "right";
}

function addBullets(slide, bullets, top = 120) {
  const box = slide.shapes.add({
    geometry: "roundRect",
    position: { left: 48, top, width: 1184, height: H - top - 48 },
    fill: C.panel,
    line: { style: "solid", fill: "#334155", width: 1 },
  });
  box.text = bullets.map((b) => `• ${b}`);
  box.text.typeface = FONT_BODY;
  box.text.fontSize = 24;
  box.text.color = C.text;
  box.text.insets = { left: 28, right: 28, top: 24, bottom: 24 };
  box.text.lineSpacing = 1.4;
}

function addCoverSlide(presentation, data, pageNum) {
  const slide = presentation.slides.add();
  addBg(slide);
  slide.shapes.add({
    geometry: "rect",
    position: { left: 0, top: 0, width: W, height: 6 },
    fill: C.accent,
    line: { style: "none" },
  });
  const title = slide.shapes.add({
    geometry: "rect",
    position: { left: 80, top: 180, width: 1120, height: 120 },
    fill: { type: "none" },
    line: { style: "none" },
  });
  title.text = data.title;
  title.text.typeface = FONT_TITLE;
  title.text.fontSize = 44;
  title.text.bold = true;
  title.text.color = C.text;
  title.text.alignment = "center";

  const sub = slide.shapes.add({
    geometry: "rect",
    position: { left: 80, top: 310, width: 1120, height: 60 },
    fill: { type: "none" },
    line: { style: "none" },
  });
  sub.text = data.subtitle;
  sub.text.typeface = FONT_BODY;
  sub.text.fontSize = 26;
  sub.text.color = C.accent2;
  sub.text.alignment = "center";

  addBullets(slide, data.bullets, 420);
  slide.speakerNotes.setText(data.notes);
  return slide;
}

function addContentSlide(presentation, data, pageNum) {
  const slide = presentation.slides.add();
  addBg(slide);
  addHeader(slide, data.title, pageNum);

  const bullets = data.bullets || [];
  const bodyTop = bullets.length > 4 ? 110 : 120;
  addBullets(slide, bullets, bodyTop);

  if (data.body) {
    const body = slide.shapes.add({
      geometry: "rect",
      position: { left: 48, top: H - 130, width: 1184, height: 80 },
      fill: { type: "none" },
      line: { style: "none" },
    });
    body.text = data.body;
    body.text.typeface = FONT_BODY;
    body.text.fontSize = 20;
    body.text.color = C.muted;
    body.text.italic = true;
  }

  slide.speakerNotes.setText(data.notes);
  return slide;
}

const presentation = Presentation.create({ slideSize: { width: W, height: H } });

SLIDES.forEach((data, i) => {
  const pageNum = i + 1;
  if (pageNum === 1) addCoverSlide(presentation, data, pageNum);
  else addContentSlide(presentation, data, pageNum);
});

const pptx = await PresentationFile.exportPptx(presentation);
await pptx.save(path.join(OUT_DIR, "安全檔案上傳與存取控制系統_期末專題報告.pptx"));

console.log(`Exported ${presentation.slides.count} slides to ${OUT_DIR}`);
