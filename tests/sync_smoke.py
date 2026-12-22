"""真實本機 CDP 回歸測試；只使用隔離的 HTML 沙盒及模擬資料。"""
from pathlib import Path
from tempfile import TemporaryDirectory
import http.server,json,os,shutil,socket,subprocess,threading,time
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
MULTI=(ROOT/'inject/locales.js').exists()
HTML='''<!doctype html><meta charset="utf-8"><button id="settings" title="Settings">Settings</button>
<button id="unknown">Custom unseen setting label</button>
<div data-message-author-role="user">Private project secret phrase <button>Private chat button label</button></div>
<pre>sudo apt install private</pre><textarea id="draft">Keep this draft</textarea>'''
class Handler(http.server.BaseHTTPRequestHandler):
 def do_GET(self):
  self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(HTML.encode())
 def log_message(self,*args):pass
def port():
 with socket.socket() as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]
with TemporaryDirectory(prefix='agy-sync-') as td:
 td=Path(td);work=td/'work';work.mkdir()
 for d in ['inject','dictionary','tools']:shutil.copytree(ROOT/d,work/d)
 f=work/('missing.zh-TW.json' if MULTI else 'missing.json')
 (work/'loader.pid').write_text(str(os.getpid()))
 f.write_text(json.dumps(['stale file contents']))
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{server.server_port}/';dp=port()
 chrome=os.environ.get('AGY_TEST_CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome')
 assert chrome
 blog=open(td/'browser.log','w');llog=open(td/'loader.log','w')
 bp=subprocess.Popen([chrome,'--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',f'--user-data-dir={td/"profile"}',f'--remote-debugging-port={dp}','--remote-debugging-address=127.0.0.1',url],stdout=blog,stderr=blog)
 loader=None
 try:
  with sync_playwright() as p:
   for _ in range(30):
    try: b=p.chromium.connect_over_cdp(f'http://127.0.0.1:{dp}',timeout=1000);break
    except Exception as e: last=str(e);time.sleep(.3)
   else: raise RuntimeError(last+(td/'browser.log').read_text(errors='replace')[-2000:])
   pg=b.contexts[0].pages[0];pg.goto(url)
   cmd=['node',str(work/'inject/loader.js'),'--port',str(dp)]
   loader=subprocess.Popen(cmd,stdout=llog,stderr=llog)
   def status_ok(locale='zh-TW',count=1):
    pg.wait_for_function("(p)=>window.__AGY_ZH?.syncStatus?.results?.[p[0]]?.ok===true && window.__AGY_ZH.syncStatus.results[p[0]].savedCount===p[1]",arg=[locale,count],timeout=25000)
   status_ok()
   assert pg.locator('#settings').inner_text()=='設定'
   assert pg.locator('#settings').get_attribute('title')=='設定'
   assert json.loads(f.read_text())==['Custom unseen setting label']
   assert json.loads(f.with_name(f.name.replace('.json','.legacy-backup.json')).read_text())==['stale file contents']
   assert pg.locator('#draft').input_value()=='Keep this draft'
   st=json.loads((work/'loader.status.json').read_text()); token=st['session']
   dup=subprocess.run(cmd,capture_output=True,text=True,timeout=5)
   assert dup.returncode==0 and 'IPC' in dup.stdout
   assert json.loads((work/'loader.status.json').read_text())['session']==token
   # 載入器回覆驗證筆數，且禁止覆蓋草稿。
   btn=pg.locator('[data-agy-zh-ui] button').first
   btn.click()
   pg.wait_for_function('window.__AGY_ZH.pendingFlush===null',timeout=16000)
   assert pg.locator('#draft').input_value()=='Keep this draft'
   pg.wait_for_function("document.querySelector('[data-agy-zh-ui] button').textContent.includes('已儲存 1')",timeout=15000)
   # 失敗時不謊稱成功，實際讀寫錯誤必須反映在回傳狀態。
   f.unlink();f.mkdir()
   pg.wait_for_function("window.__AGY_ZH.syncStatus.results['zh-TW'].ok===false",timeout=22000)
   assert '待同步' in btn.inner_text()
   f.rmdir()
   status_ok()
   pg.locator('#unknown').evaluate('(n)=>n.remove()')
   status_ok(count=0)
   assert json.loads(f.read_text())==[]
   if MULTI:
    pg.get_by_role('button',name='简体中文',exact=True).click()
    pg.wait_for_function("window.__AGY_ZH.locale==='zh-CN' && document.querySelector('#settings').textContent==='设置'",timeout=10000)
    status_ok('zh-CN',0)
    pg.get_by_role('button',name='English',exact=True).click();assert pg.locator('#settings').inner_text()=='Settings'
    pg.get_by_role('button',name='繁體中文',exact=True).click();assert pg.locator('#settings').inner_text()=='設定'
   stop=subprocess.run(['node',str(work/'tools/stop-loader.js')],capture_output=True,text=True,timeout=15)
   assert stop.returncode==0, stop.stderr
   loader.wait(timeout=10)
   pg.wait_for_function("document.querySelector('[data-agy-zh-ui] button').textContent.includes('離線')",timeout=12000)
   btn.click();assert pg.locator('#draft').input_value()=='Keep this draft'
   print('PASS:', 'multilingual' if MULTI else 'traditional', 'stale PID recovery, OS lock, file backup and verified live counts, protected draft, save failure, removed candidate, graceful stop, offline UI')
 except Exception:
  print((td/'loader.log').read_text(errors='replace')[-5000:]);raise
 finally:
  if loader and loader.poll() is None:loader.terminate();loader.wait(timeout=10)
  bp.terminate();bp.wait(timeout=10);server.shutdown();blog.close();llog.close()
