// Antigravity UI 載入器：OS 級單一實例、可驗證心跳與補翻確認。
const http=require('http'), fs=require('fs'), path=require('path'), crypto=require('crypto');
const RT=require('./runtime-state');
const ROOT=path.resolve(__dirname,'..');
const arg=n=>{const i=process.argv.indexOf('--'+n);return i>0?process.argv[i+1]:undefined;};
const PORT=+(arg('port')||9333);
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
const F={tr:path.join(ROOT,'inject','translator.js'),state:path.join(ROOT,'state.json'),pid:path.join(ROOT,'loader.pid'),log:path.join(ROOT,'loader.log')};
const log=(...a)=>{const line=new Date().toISOString()+' '+a.join(' ');console.log(line);try{fs.appendFileSync(F.log,line+'\n');}catch{}};
const readJson=(f,d)=>{try{return RT.readJSON(f,d);}catch(e){log('JSON 讀取失敗',path.basename(f));return d;}};
function loadDict() {
  const dir = path.join(ROOT, 'dictionary'), out = { keep: [], ignore: [], commands: {}, exact: {}, patterns: [] };
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json')).sort((a, b) => (a === 'custom.json') - (b === 'custom.json') || a.localeCompare(b))) {
    const d = RT.readJSON(path.join(dir, f), {});
    out.keep.push(...(d.keep || [])); out.ignore.push(...(d.ignore || [])); Object.assign(out.commands, d.commands); Object.assign(out.exact, d.exact); out.patterns.push(...(d.patterns || []));
  }
  return out;
}
const LOCALES=['zh-TW'];
const dictionaries=()=>({'zh-TW':loadDict()});
const stamp=()=>fs.readdirSync(path.join(ROOT,'dictionary')).filter(f=>f.endsWith('.json')).sort().map(f=>{const s=fs.statSync(path.join(ROOT,'dictionary',f));return f+':'+s.mtimeMs+':'+s.size;}).join('|');
const missingFile=()=>path.join(ROOT,'missing.json');
const source=()=> revisionPrefix() + 'window.__AGY_DICT = ' + JSON.stringify(loadDict()) + ';\n' + fs.readFileSync(F.tr,'utf8');

const revision=()=>crypto.createHash('sha256').update(stamp()).digest('hex');
const revisionPrefix=()=> 'window.__AGY_DICT_REV = '+JSON.stringify(revision())+';\n';
function appVersion(){
  if(!APP)return 'unknown';
  try{return fs.readFileSync(path.join(APP,'version'),'utf8').trim();}catch{}
  try{return JSON.parse(fs.readFileSync(path.join(APP,'resources','app','package.json'),'utf8')).version||'unknown';}catch{}
  return 'unknown';
}
function getJson(p){return new Promise((res,rej)=>{
  const req=http.get({host:'127.0.0.1',port:PORT,path:p,timeout:3000},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d));}catch(e){rej(e);}});});
  req.on('timeout',()=>req.destroy(new Error('timeout')));req.on('error',rej);
});}
const sessions=new Map(), results={}, stateFor=s=>({session:RT.SESSION,at:Date.now(),ready:s.ready,results});
const isUi=t=>t.type==='page'&&/^https?:\/\/127\.0\.0\.1:\d+\/(?:$|c\/|#t=|\?)/.test(t.url);
async function evalIn(s,expression){const r=await s.call('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error('evaluation failed');return r.result?.value;}
function attach(t){
  let addr;try{addr=new URL(t.webSocketDebuggerUrl);}catch{return;}
  if(addr.protocol!=='ws:'||addr.hostname!=='127.0.0.1'||+addr.port!==PORT)return;
  const ws=new WebSocket(t.webSocketDebuggerUrl);let id=0;const waits=new Map();
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    if(ws.readyState!==WebSocket.OPEN){reject(Error('socket not ready'));return;}
    const i=++id,timer=setTimeout(()=>{waits.delete(i);reject(Error('CDP timeout'));},4000);
    waits.set(i,{resolve,reject,timer});try{ws.send(JSON.stringify({id:i,method,params}));}catch(e){clearTimeout(timer);waits.delete(i);reject(e);}
  });
  const s={ws,call,ready:false,opened:false,upgrade:false};sessions.set(t.id,s);
  const close=()=>{for(const w of waits.values()){clearTimeout(w.timer);w.reject(Error('socket closed'));}waits.clear();if(sessions.get(t.id)===s)sessions.delete(t.id);};
  ws.onmessage=m=>{try{const d=JSON.parse(m.data),w=waits.get(d.id);if(w){clearTimeout(w.timer);waits.delete(d.id);d.error?w.reject(Error(d.error.message)):w.resolve(d.result);}}catch{}};
  ws.onclose=close;ws.onerror=close;
  ws.onopen=async()=>{try{
    await call('Page.enable');await setInit(s,source());s.opened=true;
    await ensureTranslator(s);
    log(s.upgrade?'既有 UI 需在儲存工作後重開':'已連線 UI');
  }catch(e){log('連線未完成',e.message);ws.close();}};
}
async function setInit(s,src){
  if(s.initScript)await s.call('Page.removeScriptToEvaluateOnNewDocument',{identifier:s.initScript});
  s.initScript=(await s.call('Page.addScriptToEvaluateOnNewDocument',{source:src})).identifier;
}
async function ensureTranslator(s){
  const v=await evalIn(s,'window.__AGY_ZH?.version || 0');
  if(v>0&&v<8){s.ready=false;s.upgrade=true;return false;} // 不強制重新載入工作畫面
  if(!v || await evalIn(s,'window.__AGY_DICT_REV || null')!==revision()){const src=source();await setInit(s,src);await evalIn(s,src);}
  s.ready=(await evalIn(s,'window.__AGY_ZH?.version || 0'))>=8;s.upgrade=false;return s.ready;
}
async function heartbeat(s){
  if(!s.opened)return;
  if(!await ensureTranslator(s))return;
  await evalIn(s,'window.__AGY_ZH.receiveStatus('+JSON.stringify(stateFor(s))+');1');
}
function acceptString(x){return typeof x==='string'&&x.length>1&&x.length<160&&!/[\r\n]/.test(x);}
async function collectMissing(){
  const ds=dictionaries(), scanned={}, good=new Set(), failed=[...sessions].filter(([id,s])=>!s.ready).map(([id])=>id);
  for(const l of LOCALES)scanned[l]=new Set();
  for(const [key,s] of sessions){
    if(!s.ready)continue;
    try{
      const data=await evalIn(s,'window.__AGY_ZH.scanMissing()');
      if(!data||!LOCALES.includes(data.locale)||!Array.isArray(data.values))continue;
      good.add(data.locale);
      data.values.filter(acceptString).forEach(x=>scanned[data.locale].add(x));
    }catch(e){failed.push(key);}
  }
  // 只將本次在線 UI 確認的候選寫入，不把舊檔案或其他語系數字當成即時資料。
  for(const locale of LOCALES){
    if(!good.has(locale)){results[locale]={...results[locale],ok:false,error:'尚無該語言的在線掃描'};continue;}
    try{
      const d=ds[locale], known=new Set([...d.keep,...d.ignore,...Object.keys(d.exact),...Object.keys(d.commands)]),
        pats=d.patterns.map(p=>new RegExp(p[0]));
      const values=[...scanned[locale]].filter(x=>!known.has(x)&&!pats.some(re=>re.test(x)));
      const file=missingFile(locale), backup=file.replace(/\.json$/,'.legacy-backup.json');
      if(fs.existsSync(file)&&!fs.existsSync(backup))try{fs.copyFileSync(file,backup,fs.constants.COPYFILE_EXCL);}catch(e){if(e.code!=='EEXIST')throw e;}
      results[locale]={...(liveLock.check()?RT.saveVerified(file,values):(()=>{throw Error("instance lock expired");})()),ok:failed.length===0,error:failed.length?'部分視窗未完成掃描':null};
    }catch(e){results[locale]={...results[locale],ok:false,error:'儲存或重新讀取失敗'};log('補翻儲存失敗',e.code||e.message);}
  }
  return results;
}
let lastStamp='',lastTr=0, lastCollect=0,fails=0,connectedOnce=false,ticking=false;
async function tick(){
  if(RT.wantsStop(ROOT)){log('收到本次實例的停止請求');process.exit(0);}
  let list;
  try{list=await getJson('/json/list');fails=0;connectedOnce=true;}
  catch{RT.publishStatus(ROOT,{state:'waiting-cdp',results});if(++fails>(connectedOnce?15:30))process.exit(0);return;}
  const ids=new Set(list.filter(isUi).map(t=>t.id));
  for(const [id,s] of sessions)if(!ids.has(id)){s.ws.close();sessions.delete(id);}
  for(const t of list.filter(isUi))if(!sessions.has(t.id))attach(t);
  const nowStamp=stamp(),tm=fs.statSync(F.tr).mtimeMs;
  if(lastStamp&&nowStamp!==lastStamp){
    const src=source();
    for(const s of sessions.values())if(s.opened)try{await setInit(s,src);if(s.ready)await evalIn(s,src);}catch{}
    lastCollect=0;
  }
  if(lastTr&&tm!==lastTr){for(const s of sessions.values())if(s.opened)try{await setInit(s,source());}catch{};log('翻譯器程式已更新，請在儲存工作後重開 Antigravity');}
  lastStamp=nowStamp;lastTr=tm;
  for(const s of sessions.values())try{await heartbeat(s);}catch{s.ready=false;}
  const requests=[];
  for(const s of sessions.values())if(s.ready)try{
    const req=await evalIn(s,'window.__AGY_ZH.pendingFlush || null');
    if(req&&typeof req.id==='string'&&LOCALES.includes(req.locale))requests.push({s,req});
  }catch{}
  if(requests.length||Date.now()-lastCollect>=8000){
    await collectMissing();lastCollect=Date.now();
    for(const {s,req} of requests)try{
      await evalIn(s,'window.__AGY_ZH.receiveFlush('+JSON.stringify({id:req.id,locale:req.locale,session:RT.SESSION,...results[req.locale]})+');1');
    }catch{}
    for(const s of sessions.values())if(s.ready)try{await evalIn(s,'window.__AGY_ZH.receiveStatus('+JSON.stringify(stateFor(s))+');1');}catch{}
  }
  RT.publishStatus(ROOT,{state:[...sessions.values()].some(s=>s.ready)?'online':[...sessions.values()].some(s=>s.upgrade)?'restart-required':'waiting-ui',targets:sessions.size,readyTargets:[...sessions.values()].filter(s=>s.ready).length,results});
}
async function safeTick(){try{if(!liveLock?.renew())throw Error('instance lease lost');}catch(e){log('實例鎖已失效，停止',e.message);process.exit(1);}if(ticking)return;ticking=true;try{await tick();}catch(e){log('巡檢錯誤',e.message);try{RT.publishStatus(ROOT,{state:'error',results});}catch{}}finally{ticking=false;}}
let liveLock;
async function main(){
  const lock=liveLock=await RT.acquireLock(PORT);
  if(!lock){log('同一個除錯埠已有活躍載入器（IPC 鎖）');return;}
  // 僅作相容識別，永不按舊 PID 判斷或終止。
  fs.writeFileSync(F.pid,String(process.pid));RT.publishStatus(ROOT,{state:'starting',results});
  process.on('exit',()=>{RT.cleanup(ROOT);try{liveLock.close();}catch{}});process.on('SIGINT',()=>process.exit(0));process.on('SIGTERM',()=>process.exit(0));
  const v=appVersion(),st=readJson(F.state,{});
  RT.atomicJSON(F.state,{...st,appVersion:v,lastRun:new Date().toISOString()});
  log('載入器啟動',PORT,v,liveLock.kind);
  safeTick();setInterval(safeTick,2000);
}
main().catch(e=>{log('啟動失敗',e.message);if(liveLock)liveLock.close();process.exit(1);});
