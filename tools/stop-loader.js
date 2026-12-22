// 安全停止：只向目前載入器的 session 發送本機停止請求，不按 PID 強制結束程序。
const path=require('path'), fs=require('fs');
const {readJSON,atomicJSON,statusFile,stopFile}=require('../inject/runtime-state');
const root=path.resolve(__dirname,'..');
async function main(){
  const state=readJSON(statusFile(root),{});
  if(!state.session || state.state==='stopped' || Date.now()-state.heartbeat>15000){
    console.log('沒有已確認在線的新版載入器。若仍在使用舊版，請先完全關閉 Antigravity。');
    return;
  }
  atomicJSON(stopFile(root),{session:state.session});
  for(let i=0;i<25;i++){
    await new Promise(r=>setTimeout(r,400));
    const now=readJSON(statusFile(root),{});
    if(now.session!==state.session || now.state==='stopped'){console.log('已確認載入器停止。');return;}
  }
  console.error('尚未收到停止確認，請先完全關閉 Antigravity 後重試。');process.exitCode=1;
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
