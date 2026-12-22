// 單一實例由作業系統持有的本機 IPC 鎖保護，不以 PID 數字判斷生命週期。
const fs = require('fs'), path = require('path'), net = require('net'), os = require('os'), crypto = require('crypto');
const SESSION = crypto.randomUUID();
function lockName(port) {
  const hash = crypto.createHash('sha256').update(os.userInfo().username + ':' + port).digest('hex').slice(0,24);
  return process.platform === 'win32' ? '\\\\.\\pipe\\agy-zh-' + hash : '\0agy-zh-' + hash;
}
const LEASE_MS=45000;
function acquireFileLease(port) {
  // 某些環境禁止 IPC；使用私有目錄 + 原子建立 + 不可變實例 token + 心跳租約。
  const hash=crypto.createHash('sha256').update(os.userInfo().username+':'+port).digest('hex').slice(0,24);
  const dir=path.join(os.tmpdir(),'agy-lease-'+hash);
  const file=path.join(dir,'owner.json'), guard=path.join(dir,'reclaim');
  function own() {try{return JSON.parse(fs.readFileSync(file,'utf8')).session===SESSION;}catch{return false;}}
  try{fs.mkdirSync(dir,{mode:0o700});}
  catch(e){
    if(e.code!=='EEXIST')throw e;
    const stat=fs.lstatSync(dir);
    if(!stat.isDirectory()||stat.isSymbolicLink()||(process.platform!=='win32'&&(stat.uid!==process.getuid()||(stat.mode&0o077))))throw Error('unsafe lock directory');
    let heartbeat;try{heartbeat=fs.statSync(file).mtimeMs;}catch{heartbeat=stat.mtimeMs;}
    if(Date.now()-heartbeat<LEASE_MS)return null;
    // 只有一個搶救者可回收過期的 owner；不依 PID 是否被重用。
    try{fs.mkdirSync(guard,{mode:0o700});}catch(e){
      if(e.code!=='EEXIST')throw e;
      // 回收者若崩潰，下一次可在租約逾時後重試。
      if(Date.now()-fs.statSync(guard).mtimeMs<LEASE_MS)return null;
      try{fs.rmdirSync(guard);}catch{return null;}
      return null;
    }
    try{
      let now;try{now=fs.statSync(file).mtimeMs;}catch{now=stat.mtimeMs;}
      if(Date.now()-now<LEASE_MS)return null;
      try{fs.unlinkSync(file);}catch(e){if(e.code!=='ENOENT')throw e;}
      fs.writeFileSync(file,JSON.stringify({session:SESSION,pid:process.pid}),{flag:'wx',mode:0o600});
    } finally {try{fs.rmdirSync(guard);}catch{}}
    if(!own())return null;
    return handle();
  }
  fs.writeFileSync(file,JSON.stringify({session:SESSION,pid:process.pid}),{flag:'wx',mode:0o600});
  return handle();
  function handle(){
    return {kind:'file-lease',check:own,renew(){if(!own())return false;const t=new Date();fs.utimesSync(file,t,t);return true;},
      close(){if(own()){try{fs.unlinkSync(file);}catch{};try{fs.rmdirSync(dir);}catch{}}}};
  }
}
async function acquireLock(port) {
  const server = net.createServer(socket => socket.destroy());
  try{
    return await new Promise((resolve,reject) => {
      server.once('error', e => e.code === 'EADDRINUSE' ? resolve(null) : reject(e));
      server.listen({path:lockName(port),exclusive:true}, () => resolve({kind:'ipc',check:()=>server.listening,renew:()=>server.listening,close:()=>server.close()}));
    });
  }catch(e){
    if(!['EPERM','EACCES','ENOTSUP','EINVAL','EAFNOSUPPORT'].includes(e.code))throw e;
    return acquireFileLease(port);
  }
}
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file,'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return fallback; throw e; }
}
function atomicJSON(file, data) {
  const tmp = file + '.' + crypto.randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(data,null,2)+'\n', {flag:'wx',mode:0o600});
    fs.renameSync(tmp,file);
  } finally { try {fs.unlinkSync(tmp);} catch {} }
}
function saveVerified(file,list) {
  const values = [...new Set(list)].sort();
  atomicJSON(file,values);
  const check = readJSON(file, null);
  if (!Array.isArray(check) || JSON.stringify(check)!==JSON.stringify(values)) throw new Error('write verification failed');
  return {ok:true,savedCount:check.length,savedAt:Date.now()};
}
const statusFile = root => path.join(root,'loader.status.json');
const stopFile = root => path.join(root,'loader.stop.json');
function publishStatus(root,data) {atomicJSON(statusFile(root),{...data,session:SESSION,pid:process.pid,heartbeat:Date.now()});}
function wantsStop(root) {
  try {return readJSON(stopFile(root),{}).session === SESSION;} catch{return false;}
}
function cleanup(root) {
  // 只清理由本次執行產生的狀態，不使用 PID 終止任何程序。
  try { if (readJSON(statusFile(root),{}).session===SESSION) publishStatus(root,{state:'stopped'}); } catch {}
  try { if (+fs.readFileSync(path.join(root,'loader.pid'),'utf8')===process.pid) fs.unlinkSync(path.join(root,'loader.pid')); } catch {}
  try { if (wantsStop(root)) fs.unlinkSync(stopFile(root)); } catch {}
}
module.exports={SESSION,lockName,acquireLock,readJSON,atomicJSON,saveVerified,publishStatus,wantsStop,cleanup,statusFile,stopFile};
