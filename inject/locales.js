// 多語 UI 字典：相同的英文索引，各語言互相隔離。
const fs = require('fs'), path = require('path');
const LOCALES = ['zh-TW', 'zh-CN'];
const empty = () => ({keep: [], ignore: [], commands: {}, exact: {}, patterns: []});
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (err) { if (err.code !== 'ENOENT') console.warn('Dictionary read failed:', file, err.message); return fallback; }
}
function files(root, locale) {
  if (!LOCALES.includes(locale)) throw new Error('Unsupported locale: ' + locale);
  const dir = path.join(root, 'dictionary', locale);
  const list = fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'custom.json').sort().map(f => path.join(dir, f));
  // 升級舊版時，既有個人繁中字典仍然生效，但不流入簡中。
  if (locale === 'zh-TW') list.push(path.join(root, 'dictionary', 'custom.json'));
  list.push(path.join(dir, 'custom.json'));
  return list.filter(file => fs.existsSync(file));
}
function loadDict(root, locale) {
  const out = empty();
  for (const file of files(root, locale)) {
    const d = readJson(file, {});
    out.keep.push(...(d.keep || [])); out.ignore.push(...(d.ignore || []));
    Object.assign(out.commands, d.commands); Object.assign(out.exact, d.exact);
    out.patterns.push(...(d.patterns || []));
  }
  return out;
}
function loadDicts(root) {
  return Object.fromEntries(LOCALES.map(locale => [locale, loadDict(root, locale)]));
}
// 包含新增、刪除、mtime/大小變更；避免只取最大時間戳漏掉變更。
function dictStamp(root) {
  return LOCALES.flatMap(locale => files(root, locale)).map(f => {
    const s = fs.statSync(f); return f + ':' + s.mtimeMs + ':' + s.size;
  }).join('|');
}
function missingPath(root, locale) {
  if (!LOCALES.includes(locale)) throw new Error('Unsupported locale: ' + locale);
  return path.join(root, 'missing.' + locale + '.json');
}
module.exports = {LOCALES, loadDict, loadDicts, dictStamp, missingPath};
