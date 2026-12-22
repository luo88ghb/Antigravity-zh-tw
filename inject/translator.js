// Antigravity 多語 UI：loader 注入 window.__AGY_DICTS，同時提供兩套字典。
(() => {
  if (window.__AGY_ZH) { window.__AGY_ZH.reload(window.__AGY_DICTS); return; }
  const KEY = 'agy-ui-locale', LEGACY_KEY = 'agy-zh-enabled';
  const LOCALES = ['en', 'zh-TW', 'zh-CN'];
  const storedLocale = localStorage.getItem(KEY);
  let locale = LOCALES.includes(storedLocale) ? storedLocale : (localStorage.getItem(LEGACY_KEY) === '0' ? 'en' : 'zh-TW');
  let dictionaries = window.__AGY_DICTS || {};
  const labels = {
    en: {synced:'English UI', pending:'Translate UI', help:'Select EN / 繁中 / 简中', recording:'Recording…', done:'Copied', filled:'Ready to send', failed:'Loader unavailable'},
    'zh-TW': {synced:'字典已同步 ✓', pending:'補翻 UI', help:'選擇 EN／繁中／简中', recording:'記錄中…', done:'已記錄，已複製指令', filled:'已填入，請按送出', failed:'載入器未回應'},
    'zh-CN': {synced:'词典已同步 ✓', pending:'补译 UI', help:'选择 EN／繁中／简中', recording:'记录中…', done:'已记录，已复制指令', filled:'已填入，请点击发送', failed:'加载器未响应'}
  };
  const SKIP = 'script,style,code,pre,textarea,input,[contenteditable="true"],.monaco-editor,[data-agy-zh-ui]';
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  const origText = new WeakMap(), origAttr = new WeakMap();
  const missingByLocale = {'zh-TW': new Set(), 'zh-CN': new Set()};
  const missing = () => missingByLocale[locale];
  let dict = { keep: [], ignore: [], commands: {}, exact: {}, patterns: [] }, pats = [], ignoreSet = new Set(), keepSet = new Set(), on = locale !== 'en';

  const load = d => {
    dict = d || dict;
    pats = (dict.patterns || []).map(([p, r, o]) => [new RegExp(p), r, o && +o.split(':')[1]]);
    ignoreSet = new Set(dict.ignore || []);
    keepSet = new Set(dict.keep || []);
  };
  // 指令/功能名稱：保留英文，後面加中文註解
  const cmdForm = c => { const zh = (dict.commands || {})[c]; return zh ? c + '（' + zh + '）' : c; };
  const PROSE = 'p,li,h1,h2,h3,h4,h5,h6,blockquote,td,th,.prose,[data-message-author-role]';
  const tr = (s, el) => {
    const t = s.trim();
    if (!t) return null;
    if (keepSet.has(t)) return null;
    let z = dict.exact[t];
    if (z === undefined && dict.commands && dict.commands[t]) z = cmdForm(t);
    if (z === undefined) for (const [re, r, cg] of pats) {
      if (!re.test(t)) continue;
      z = t.replace(re, (...m) => r.replace(/\$(\d)/g, (_, i) => { const g = m[+i] === undefined ? '' : m[+i]; return +i === cg ? cmdForm(g) : g; }));
      z = z.replace(/(\d+) days?/g, '$1 天').replace(/(\d+) hours?/g, locale === 'zh-CN' ? '$1 小时' : '$1 小時').replace(/(\d+) minutes?/g, locale === 'zh-CN' ? '$1 分钟' : '$1 分鐘').replace(/(\d+) seconds?/g, '$1 秒');
      break;
    }
    if (z === undefined) {
      if (!ignoreSet.has(t) && t.length < 160 && !t.includes('\n') && /[A-Za-z]{2}/.test(t) && !/[\u4e00-\u9fff]/.test(t) && !(el && el.closest && el.closest(PROSE))) missing()?.add(t);
      return null;
    }
    return s.replace(t, z);
  };
  const skip = el => el && el.closest && el.closest(SKIP + ',[data-message-author-role],.prose');

  function applyNode(n) {
    if (n.nodeType === 3) {
      if (skip(n.parentElement)) return;
      const cur = n.nodeValue;
      if (on) { const src = origText.has(n) && cur === origText.get(n).zh ? origText.get(n).en : cur; const z = tr(src, n.parentElement); if (z !== null) { origText.set(n, { en: src, zh: z }); if (cur !== z) n.nodeValue = z; } }
      else if (origText.has(n)) { const o = origText.get(n); if (cur === o.zh) n.nodeValue = o.en; origText.delete(n); }
    } else if (n.nodeType === 1) {
      if (skip(n)) return;
      for (const a of ATTRS) {
        const cur = n.getAttribute(a); if (cur === null) continue;
        let m = origAttr.get(n); if (!m) origAttr.set(n, m = {});
        if (on) { const src = m[a] && cur === m[a].zh ? m[a].en : cur; const z = tr(src, n); if (z !== null) { m[a] = { en: src, zh: z }; if (cur !== z) n.setAttribute(a, z); } }
        else if (m[a]) { if (cur === m[a].zh) n.setAttribute(a, m[a].en); delete m[a]; }
      }
    }
  }
  function sweep(root) {
    applyNode(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) { applyNode(n); if (n.shadowRoot) { sweep(n.shadowRoot); observe(n.shadowRoot); } }
  }
  let pending = new Set(), raf = 0;
  const flush = () => { raf = 0; const p = pending; pending = new Set(); p.forEach(n => n.isConnected && sweep(n)); };
  const mo = new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'childList') m.addedNodes.forEach(n => pending.add(n));
      else if (m.type === 'characterData') pending.add(m.target);
      else if (m.type === 'attributes') pending.add(m.target);
    }
    if (!raf) raf = requestAnimationFrame(flush);
  });
  function observe(root) { mo.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS }); }

  // 浮動按鈕列：[補翻 UI (N)] [EN] [繁中] [简中]（預設右上角標題列左側，可按住拖曳移動、雙擊右鍵重設）
  const POS_KEY = 'agy-zh-pos';
  const bar = document.createElement('div');
  bar.setAttribute('data-agy-zh-ui', '');
  const applyPos = p => {
    bar.style.top = p && p.top !== undefined ? p.top + 'px' : '6px';
    if (p && p.left !== undefined) { bar.style.left = p.left + 'px'; bar.style.right = 'auto'; }
    else { bar.style.left = 'auto'; bar.style.right = '155px'; }
  };
  bar.style.cssText = 'position:fixed;z-index:2147483647;display:flex;gap:5px;align-items:center;-webkit-app-region:no-drag;user-select:none';
  try { applyPos(JSON.parse(localStorage.getItem(POS_KEY) || 'null')); } catch { applyPos(null); }
  const mk = () => { const b = document.createElement('button'); b.style.cssText = 'padding:2px 9px;border-radius:12px;border:1px solid #666;background:rgba(31,31,31,.9);color:#fafafa;font:11px system-ui;cursor:pointer;opacity:.8;line-height:1.4'; b.onmouseenter = () => b.style.opacity = 1; b.onmouseleave = () => b.style.opacity = .8; return b; };
  const fbtn = mk();
  const languageButtons = new Map(LOCALES.map((id,i) => {
    const b = mk(); b.textContent = ['EN','繁中','简中'][i]; b.dataset.locale = id;
    b.setAttribute('aria-label', ['English','繁體中文','简体中文'][i]); return [id,b];
  }));
  bar.append(fbtn, ...languageButtons.values());
  let dragged = false;
  bar.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    dragged = false;
    const sx = e.clientX, sy = e.clientY, r = bar.getBoundingClientRect();
    const mv = ev => {
      if (!dragged && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      dragged = true;
      const left = Math.max(4, Math.min(innerWidth - r.width - 4, r.left + ev.clientX - sx));
      const top = Math.max(4, Math.min(innerHeight - r.height - 4, r.top + ev.clientY - sy));
      applyPos({ left, top });
    };
    const up = () => {
      removeEventListener('mousemove', mv); removeEventListener('mouseup', up);
      if (dragged) { const nr = bar.getBoundingClientRect(); localStorage.setItem(POS_KEY, JSON.stringify({ left: Math.round(nr.left), top: Math.round(nr.top) })); }
    };
    addEventListener('mousemove', mv); addEventListener('mouseup', up);
  });
  bar.addEventListener('contextmenu', e => { e.preventDefault(); localStorage.removeItem(POS_KEY); applyPos(null); });
  const noise = t => (!/\s/.test(t) && (/[._:\/\\\-+]/.test(t) || /^[a-z]+$/.test(t))) || /^(Ctrl|Alt|Shift|Enter|Cmd)\b/i.test(t) || /^[A-Za-z]:\\/.test(t) || /[\\\/][\w.\-]+\.\w+$/.test(t) || /^[\d\s\/.,:%-]+$/.test(t) || /^\W/.test(t) || /^[0-9a-f\-]{16,}$/i.test(t) || /(--\w|https?:\/\/|^\$|^(ssh|git|node|npm|npx|powershell|python|pip|sudo|chmod|curl|tailscale|docker)\s)/i.test(t);
  const pendingList = (id = locale) => {
    if (!missingByLocale[id]) return [];
    const d = dictionaries[id] || {};
    const known = new Set([...(d.keep || []), ...(d.ignore || []), ...Object.keys(d.exact || {}), ...Object.keys(d.commands || {})]);
    const regexes = (d.patterns || []).map(p => new RegExp(p[0]));
    return [...missingByLocale[id]].filter(t => !known.has(t) && !regexes.some(re => re.test(t)) && !noise(t));
  };
  let busy = false;
  const flabel = () => {
    if (busy) return;
    const n = pendingList().length;
    const lab = labels[locale];
    fbtn.hidden = locale === 'en';
    fbtn.textContent = n ? lab.pending + ' (' + n + ')' : lab.synced;
    fbtn.title = lab.help + ' · missing.' + locale + '.json';
    fbtn.style.borderColor = n ? '#4c8bf5' : '#555';
    fbtn.style.color = n ? '#fafafa' : '#aaa';
  };
  setInterval(flabel, 2000);
  function fillInput(text) {
    try { navigator.clipboard && navigator.clipboard.writeText(text); } catch (e) {}
    const el = [...document.querySelectorAll('[contenteditable="true"],textarea')].filter(e => !e.closest('[data-agy-zh-ui]') && e.offsetParent !== null).pop();
    if (!el || (el.value ?? el.textContent ?? '').trim()) return false;
    el.focus();
    if (el.tagName === 'TEXTAREA') { const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(el, text); el.dispatchEvent(new Event('input', { bubbles: true })); }
    else { document.execCommand('selectAll'); document.execCommand('insertText', false, text); }
    return true;
  }
  fbtn.onclick = async () => {
    if (dragged || busy) return; busy = true;
    const requestLocale = locale; if (requestLocale === 'en') {busy = false; return;}
    fbtn.textContent = labels[requestLocale].recording;
    const Z = window.__AGY_ZH; Z.flushed = 0; Z.flushRequested = true;
    for (let i = 0; i < 30 && !Z.flushed; i++) await new Promise(r => setTimeout(r, 200));
    const ok = Z.flushed && fillInput((requestLocale === 'zh-CN' ? '补译' : '補翻') + ' missing ' + requestLocale);
    const lab = labels[locale];
    fbtn.textContent = Z.flushed ? (ok ? lab.filled : lab.done) : lab.failed;
    setTimeout(() => { busy = false; flabel(); }, 4000);
  };
  const label = () => {
    for (const [id,b] of languageButtons) {
      b.setAttribute('aria-pressed', String(locale === id));
      b.style.borderColor = locale === id ? '#4c8bf5' : '#666';
      b.title = labels[locale].help + ' · Ctrl+Alt+L';
    }
    flabel();
  };
  function setLocale(id, persist = true) {
    if (!LOCALES.includes(id)) return;
    // 還原先前翻譯，避免 zh-TW -> zh-CN 時累積翻譯誤差。
    on = false;
    if (document.body) sweep(document.body);
    locale = id; on = locale !== 'en';
    load(dictionaries[locale] || {keep: [],ignore: [],commands: {},exact: {},patterns: []});
    if (persist) {
      localStorage.setItem(KEY, locale);
      localStorage.setItem(LEGACY_KEY, on ? '1' : '0');
    }
    label();
    if (document.body) sweep(document.body);
  }
  function toggle() { setLocale(LOCALES[(LOCALES.indexOf(locale)+1)%LOCALES.length]); }
  for (const [id,b] of languageButtons) b.onclick = () => { if (!dragged) setLocale(id); };
  addEventListener('keydown', e => { if (e.ctrlKey && e.altKey && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); toggle(); } }, true);
  addEventListener('storage', e => { if (e.key === KEY && LOCALES.includes(e.newValue)) setLocale(e.newValue, false); });

  function start() {
    if (!bar.isConnected) document.documentElement.appendChild(bar);
    observe(document.documentElement); setLocale(locale, false);
  }
  window.__AGY_ZH = {
    reload(d) { dictionaries = d || dictionaries; setLocale(locale, false); },
    toggle, setLocale, get locale() {return locale;},
    missing: () => pendingList(),
    missingByLocale: () => Object.fromEntries(Object.keys(missingByLocale).map(id => [id,pendingList(id)])),
    version: 7, flushRequested: false, flushed: 0,
  };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
