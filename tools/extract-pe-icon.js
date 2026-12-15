// 從 PE (.exe) 唯讀無損抽出第一組多尺寸 RT_GROUP_ICON → .ico
const fs = require('fs');
const [, , exe, outIco] = process.argv;
const b = fs.readFileSync(exe);
const pe = b.readUInt32LE(0x3c);
const numSec = b.readUInt16LE(pe + 6);
const optSize = b.readUInt16LE(pe + 20);
const secOff = pe + 24 + optSize;
const secs = [];
for (let i = 0; i < numSec; i++) {
  const o = secOff + i * 40;
  secs.push({ va: b.readUInt32LE(o + 12), vs: b.readUInt32LE(o + 8), raw: b.readUInt32LE(o + 20) });
}
const rva2off = rva => { for (const s of secs) if (rva >= s.va && rva < s.va + s.vs) return s.raw + (rva - s.va); return 0; };
const rsrcRva = b.readUInt32LE(pe + 24 + (b.readUInt16LE(pe + 24) === 0x20b ? 128 : 112));
const base = rva2off(rsrcRva);

function entries(dirOff) {
  const n = b.readUInt16LE(dirOff + 12) + b.readUInt16LE(dirOff + 14);
  const out = [];
  for (let i = 0; i < n; i++) {
    const e = dirOff + 16 + i * 8;
    const id = b.readUInt32LE(e), v = b.readUInt32LE(e + 4);
    out.push({ id, isDir: !!(v & 0x80000000), off: base + (v & 0x7fffffff) });
  }
  return out;
}
const findType = t => entries(base).find(x => !(x.id & 0x80000000) && x.id === t && x.isDir);
const firstData = dir => { while (dir.isDir) dir = entries(dir.off)[0]; const rva = b.readUInt32LE(dir.off), sz = b.readUInt32LE(dir.off + 4); return b.subarray(rva2off(rva), rva2off(rva) + sz); };

const iconMap = new Map();
for (const lang of entries(findType(3).off)) {
  const data = firstData(lang);
  iconMap.set(lang.id, data);
}
const grp = firstData(entries(findType(14).off)[0]);
const count = grp.readUInt16LE(4);
const hdr = Buffer.alloc(6 + count * 16);
grp.copy(hdr, 0, 0, 6);
let off = hdr.length;
const parts = [hdr];
for (let i = 0; i < count; i++) {
  const s = 6 + i * 14, d = 6 + i * 16;
  grp.copy(hdr, d, s, s + 12);
  const id = grp.readUInt16LE(s + 12);
  const img = iconMap.get(id);
  hdr.writeUInt32LE(img.length, d + 8);
  hdr.writeUInt32LE(off, d + 12);
  parts.push(img);
  off += img.length;
  console.log(`layer ${i}: ${grp[s] || 256}x${grp[s + 1] || 256}, ${img.length} bytes`);
}
fs.writeFileSync(outIco, Buffer.concat(parts));
console.log('saved', outIco);
