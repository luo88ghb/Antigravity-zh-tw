// Antigravity Desktop 繁中載入器（常駐）：連到本機除錯埠，對每個頁面注入翻譯腳本
// 用法：node loader.js [--port 9333]   ；Antigravity 結束後自動退出
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { LOCALES, loadDicts, dictStamp, missingPath } = require('./locales');
const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : undefined; };
const PORT = +(arg('port') || 9333);
const APP = (() => {
  if (process.env.ANTIGRAVITY_HOME) return process.env.ANTIGRAVITY_HOME;
  if (process.platform === 'win32') return path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Antigravity');
  if (process.platform === 'linux') {
    for (const d of ['/opt/antigravity', '/opt/Antigravity', '/usr/lib/antigravity', '/usr/share/antigravity']) {
      if (fs.existsSync(d)) return d;
    }
  }
  return '';
})();
const F = { tr: path.join(ROOT, 'inject', 'translator.js'), state: path.join(ROOT, 'state.json'), pid: path.join(ROOT, 'loader.pid'), log: path.join(ROOT, 'loader.log') };
const log = (...a) => {
  const line = new Date().toISOString().slice(11, 19) + ' ' + a.join(' ');
  console.log(line);
  try { fs.appendFileSync(F.log, line + '\n'); } catch {}
};

// 單一實例防呆：已有載入器在執行時直接退出
try {
  const oldPid = +fs.readFileSync(F.pid, 'utf8').trim();
  if (oldPid && oldPid !== process.pid) { process.kill(oldPid, 0); process.exit(0); }
} catch {}
fs.writeFileSync(F.pid, String(process.pid));
const cleanPid = () => { try { if (+fs.readFileSync(F.pid, 'utf8').trim() === process.pid) fs.unlinkSync(F.pid); } catch {} };
process.on('exit', cleanPid); process.on('SIGINT', () => process.exit(0)); process.on('SIGTERM', () => process.exit(0));

const getJson = p => new Promise((res, rej) => http.get({ host: '127.0.0.1', port: PORT, path: p }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej));
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

// 同時提供兩份獨立字典，畫面自行選擇語言。
function buildSource() {
  return 'window.__AGY_DICTS = ' + JSON.stringify(loadDicts(ROOT)) + ';\n' + fs.readFileSync(F.tr, 'utf8');
}
function appVersion() {
  if (!APP) return 'unknown';
  try { return fs.readFileSync(path.join(APP, 'version'), 'utf8').trim(); } catch {}
  try { return JSON.parse(fs.readFileSync(path.join(APP, 'resources', 'app', 'package.json'), 'utf8')).version || 'unknown'; } catch {}
  return 'unknown';
}

const sessions = new Map(); // targetId -> {ws, call}
function attach(t) {
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0; const waits = new Map();
  const call = (method, params = {}) => new Promise((res, rej) => { const i = ++id; waits.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const s = { ws, call };
  sessions.set(t.id, s);
  ws.onmessage = m => { const d = JSON.parse(m.data); const w = waits.get(d.id); if (w) { waits.delete(d.id); d.error ? w.rej(new Error(d.error.message)) : w.res(d.result); } };
  ws.onclose = () => sessions.delete(t.id);
  ws.onerror = () => sessions.delete(t.id);
  ws.onopen = async () => {
    try {
      const src = buildSource();
      await call('Page.enable');
      s.initScript = (await call('Page.addScriptToEvaluateOnNewDocument', { source: src })).identifier;
      const r = await call('Runtime.evaluate', { expression: 'window.__AGY_ZH ? window.__AGY_ZH.version : 0', returnByValue: true });
      if (r.result.value && r.result.value < 7) { log('舊版翻譯器，重新載入頁面'); await call('Page.reload'); return; }
      await call('Runtime.evaluate', { expression: src });
      log('已注入', t.url.slice(0, 60));
    } catch (e) { log('注入失敗', e.message); }
  };
}
const isUi = t => t.type === 'page' && /^https?:\/\/127\.0\.0\.1:\d+\/(?:$|c\/|#t=|\?)/.test(t.url);

async function evalIn(s, expression) { const r = await s.call('Runtime.evaluate', { expression, returnByValue: true }); return r.result && r.result.value; }

async function collectMissing() {
  const dicts = loadDicts(ROOT);
  const result = Object.fromEntries(LOCALES.map(locale => [locale, new Set(readJson(missingPath(ROOT, locale), []))]));
  for (const s of sessions.values()) {
    try {
      const data = await evalIn(s, 'window.__AGY_ZH ? window.__AGY_ZH.missingByLocale() : {}');
      for (const locale of LOCALES) (data?.[locale] || []).forEach(x => typeof x === 'string' && result[locale].add(x));
    } catch {}
  }
  for (const locale of LOCALES) {
    const d = dicts[locale];
    const known = new Set([...d.keep, ...d.ignore, ...Object.keys(d.exact), ...Object.keys(d.commands)]);
    const patterns = d.patterns.map(p => new RegExp(p[0]));
    const entries = [...result[locale]].filter(x => typeof x === 'string' && !known.has(x) && !patterns.some(re => re.test(x))).sort();
    fs.writeFileSync(missingPath(ROOT, locale), JSON.stringify(entries, null, 2));
  }
}
let lastDictMtime = 0, lastTrMtime = 0, fails = 0, connectedOnce = false;
async function tick() {
  let list;
  try { list = await getJson('/json/list'); fails = 0; connectedOnce = true; } catch {
    const limit = connectedOnce ? 15 : 30;
    if (++fails > limit) { log('除錯埠已關閉或無法連線，載入器結束'); process.exit(0); }
    return;
  }
  for (const t of list.filter(isUi)) if (!sessions.has(t.id)) attach(t);
  // 頁面按下「補翻 missing」：立即寫入 missing.json 並通知頁面
  for (const s of sessions.values()) {
    try {
      if (await evalIn(s, 'window.__AGY_ZH && window.__AGY_ZH.flushRequested')) {
        await collectMissing();
        await evalIn(s, 'window.__AGY_ZH.flushRequested=false;window.__AGY_ZH.flushed=Date.now();1');
        log('已依要求寫入語言專屬 missing 檔案');
      }
    } catch {}
  }
  const m = dictStamp(ROOT), tm = fs.statSync(F.tr).mtimeMs;
  if (lastTrMtime && tm !== lastTrMtime) {
    log('翻譯器已更新，重新載入頁面');
    for (const s of sessions.values()) { try {
      const src = buildSource();
      if (s.initScript) await s.call('Page.removeScriptToEvaluateOnNewDocument', {identifier:s.initScript});
      s.initScript = (await s.call('Page.addScriptToEvaluateOnNewDocument', {source:src})).identifier;
      await s.call('Page.reload', { ignoreCache: false });
    } catch {} }
  } else if (lastDictMtime && m !== lastDictMtime) { log('字典已更新，重新套用'); for (const s of sessions.values()) { try {
    const src = buildSource();
    if (s.initScript) await s.call('Page.removeScriptToEvaluateOnNewDocument', {identifier:s.initScript});
    s.initScript = (await s.call('Page.addScriptToEvaluateOnNewDocument', {source:src})).identifier;
    await s.call('Runtime.evaluate', { expression: src });
  } catch {} } }
  lastDictMtime = m; lastTrMtime = tm;
}

const v = appVersion(), st = readJson(F.state, {});
if (st.appVersion && st.appVersion !== v) log(`偵測到 Antigravity 版本變更 ${st.appVersion} → ${v}，字典為字串比對，將自動套用；未命中字串依語言記錄`);
fs.writeFileSync(F.state, JSON.stringify({ ...st, appVersion: v, lastRun: new Date().toISOString() }, null, 2));
log('載入器啟動，埠', PORT, '版本', v);
let ticking = false, collecting = false;
async function scheduledTick() {
  if (ticking) return;
  ticking = true; try { await tick(); } catch (e) { log('巡查失敗', e.message); } finally { ticking = false; }
}
async function scheduledCollect() {
  if (collecting) return;
  collecting = true; try { await collectMissing(); } catch (e) { log('補翻收集失敗', e.message); } finally { collecting = false; }
}
scheduledTick(); setInterval(scheduledTick, 2000); setInterval(scheduledCollect, 10000);
