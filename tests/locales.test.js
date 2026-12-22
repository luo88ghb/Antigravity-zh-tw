const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {loadDict,loadDicts,dictStamp,missingPath} = require('../inject/locales');
const root = path.resolve(__dirname,'..');
test('both locales retain identical original keys, patterns, and keep lists', () => {
  const d = loadDicts(root), tw = d['zh-TW'], cn = d['zh-CN'];
  for (const k of ['exact','commands']) assert.deepEqual(Object.keys(tw[k]).sort(),Object.keys(cn[k]).sort());
  assert.deepEqual(tw.keep,cn.keep); assert.deepEqual(tw.ignore,cn.ignore);
  assert.deepEqual(tw.patterns.map(p => [p[0],...p.slice(2)]), cn.patterns.map(p => [p[0],...p.slice(2)]));
  for (let i=0;i<tw.patterns.length;i++) assert.deepEqual(tw.patterns[i][1].match(/\$\d+/g),cn.patterns[i][1].match(/\$\d+/g));
  assert.equal(tw.exact.Settings,'設定'); assert.equal(cn.exact.Settings,'设置');
  assert.equal(tw.exact.Projects,'專案'); assert.equal(cn.exact.Projects,'项目');
});
test('custom translations are isolated, legacy override remains zh-TW only, additions and removals are detected', () => {
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'agy-languages-'));
  try {
    fs.cpSync(path.join(root,'dictionary'),path.join(temp,'dictionary'),{recursive:true});
    const before=dictStamp(temp);
    fs.writeFileSync(path.join(temp,'dictionary','custom.json'),JSON.stringify({exact:{Settings:'舊繁中'}}));
    fs.writeFileSync(path.join(temp,'dictionary','zh-CN','custom.json'),JSON.stringify({exact:{Settings:'新简中'}}));
    assert.notEqual(dictStamp(temp),before);
    assert.equal(loadDict(temp,'zh-TW').exact.Settings,'舊繁中');
    assert.equal(loadDict(temp,'zh-CN').exact.Settings,'新简中');
    fs.unlinkSync(path.join(temp,'dictionary','zh-CN','custom.json'));
    assert.equal(loadDict(temp,'zh-CN').exact.Settings,'设置');
    assert.notEqual(missingPath(temp,'zh-TW'),missingPath(temp,'zh-CN'));
    assert.throws(()=>loadDict(temp,'../bad'));
  } finally {fs.rmSync(temp,{recursive:true,force:true});}
});
