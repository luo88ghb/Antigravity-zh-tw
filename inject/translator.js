// Antigravity 繁中翻譯器：由 loader 注入，預先定義 window.__AGY_DICT = {exact, patterns}
(() => {
  if (window.__AGY_ZH) { window.__AGY_ZH.reload(window.__AGY_DICT); return; }
  const KEY = 'agy-zh-enabled';
  const SKIP = 'script,style,code,pre,textarea,input,[contenteditable="true"],.monaco-editor,[data-agy-zh-ui]';
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  const origText = new WeakMap(), origAttr = new WeakMap();
  const missing = new Set();
  let dict = { keep: [], ignore: [], commands: {}, exact: {}, patterns: [] }, pats = [], ignoreSet = new Set(), keepSet = new Set(), on = localStorage.getItem(KEY) !== '0';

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
      z = z.replace(/(\d+) days?/g, '$1 天').replace(/(\d+) hours?/g, '$1 小時').replace(/(\d+) minutes?/g, '$1 分鐘').replace(/(\d+) seconds?/g, '$1 秒');
      break;
    }
    if (z === undefined) {
      if (!ignoreSet.has(t) && t.length < 160 && !t.includes('\n') && /[A-Za-z]{2}/.test(t) && !/[\u4e00-\u9fff]/.test(t) && !(el && el.closest && el.closest(PROSE))) missing.add(t);
      return null;
    }
    return s.replace(t, z);
  };
  const skip = el => el && el.closest && el.closest(SKIP);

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

  // 浮動按鈕列：[補翻 missing (N)] [中 → EN]（預設右上角標題列左側，可按住拖曳移動、雙擊右鍵重設）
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
  const btn = mk(), fbtn = mk();
  bar.append(fbtn, btn);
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
  const isKnown = t => keepSet.has(t) || ignoreSet.has(t) || dict.exact[t] !== undefined || (dict.commands && dict.commands[t]) || pats.some(([re]) => re.test(t));
  const noise = t => (!/\s/.test(t) && (/[._:\/\\\-+]/.test(t) || /^[a-z]+$/.test(t))) || /^(Ctrl|Alt|Shift|Enter|Cmd)\b/i.test(t) || /^[A-Za-z]:\\/.test(t) || /[\\\/][\w.\-]+\.\w+$/.test(t) || /^[\d\s\/.,:%-]+$/.test(t) || /^\W/.test(t) || /^[0-9a-f\-]{16,}$/i.test(t) || /(--\w|https?:\/\/|^\$|^(ssh|git|node|npm|npx|powershell|python|pip|sudo|chmod|curl|tailscale|docker)\s)/i.test(t);
  const pendingList = () => [...missing].filter(t => !isKnown(t) && !noise(t));
  let busy = false;
  const flabel = () => {
    if (busy) return;
    const n = pendingList().length;
    fbtn.textContent = n ? '補翻 UI (' + n + ')' : '字典已同步 ✓';
    fbtn.title = n ? '發現 ' + n + ' 條新介面字串，點擊寫入 missing.json 並填入「補翻 missing」' : '目前畫面無待補翻的介面字串（可拖曳移動，右鍵重設位置）';
    fbtn.style.borderColor = n ? '#4c8bf5' : '#555';
    fbtn.style.color = n ? '#fafafa' : '#aaa';
  };
  setInterval(flabel, 2000);
  function fillInput(text) {
    try { navigator.clipboard && navigator.clipboard.writeText(text); } catch (e) {}
    const el = [...document.querySelectorAll('[contenteditable="true"],textarea')].filter(e => !e.closest('[data-agy-zh-ui]') && e.offsetParent !== null).pop();
    if (!el) return false;
    el.focus();
    if (el.tagName === 'TEXTAREA') { const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(el, text); el.dispatchEvent(new Event('input', { bubbles: true })); }
    else { document.execCommand('selectAll'); document.execCommand('insertText', false, text); }
    return true;
  }
  fbtn.onclick = async () => {
    if (dragged || busy) return; busy = true;
    const n = pendingList().length; fbtn.textContent = '記錄中…';
    const Z = window.__AGY_ZH; Z.flushed = 0; Z.flushRequested = true;
    for (let i = 0; i < 30 && !Z.flushed; i++) await new Promise(r => setTimeout(r, 200));
    const ok = fillInput('補翻 missing');
    fbtn.textContent = Z.flushed ? (ok ? '已填入，請按送出' : '已記錄，已複製指令') : '載入器未回應';
    setTimeout(() => { busy = false; flabel(); }, 4000);
  };
  const label = () => { btn.textContent = on ? '中 → EN' : 'EN → 中'; btn.title = 'Ctrl+Alt+L（可拖曳移動，右鍵重設位置）'; flabel(); };
  function toggle(v) { on = v === undefined ? !on : v; localStorage.setItem(KEY, on ? '1' : '0'); label(); sweep(document.body); }
  btn.onclick = () => { if (!dragged) toggle(); };
  addEventListener('keydown', e => { if (e.ctrlKey && e.altKey && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); toggle(); } }, true);

  function start() {
    load(window.__AGY_DICT); label();
    if (!bar.isConnected) document.documentElement.appendChild(bar);
    observe(document.documentElement); sweep(document.body);
  }
  window.__AGY_ZH = {
    reload(d) { load(d); sweep(document.body); }, toggle,
    missing: () => pendingList(), version: 6, flushRequested: false, flushed: 0,
  };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
