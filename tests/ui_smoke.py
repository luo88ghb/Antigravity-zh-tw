"""獨立本機 HTML 樣板，透過真實 loader.js / CDP 驗證多語 UI；不需要安裝 Antigravity。"""
from pathlib import Path
from tempfile import TemporaryDirectory
import http.server, json, os, shutil, socket, subprocess, threading, time
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
HTML='''<!doctype html><meta charset="utf-8"><button id="settings" title="Settings">Settings</button>
<button id="projects">Projects</button><button id="unknown">Custom unseen setting label</button>
<div data-message-author-role="user"><span id="message">Settings</span></div>
<pre id="cli">Settings</pre><textarea id="draft">Keep this draft</textarea>
<div id="shadow"></div><script>document.getElementById('shadow').attachShadow({mode:'open'}).innerHTML='<button id="shadowlabel">Settings</button>'</script>'''
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8')
        self.end_headers(); self.wfile.write(HTML.encode())
    def log_message(self,*args): pass

def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0)); return s.getsockname()[1]

with TemporaryDirectory(prefix='agy-smoke-') as tmp:
    tmp=Path(tmp)
    work=tmp/'work'; work.mkdir()
    for dir in ['inject','dictionary']: shutil.copytree(ROOT/dir,work/dir)
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    port=free_port()
    chromium=os.environ.get('AGY_TEST_CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome')
    assert chromium, 'Chromium required'
    log=open(tmp/'browser.log','w'); loader_log=open(tmp/'loader.log','w')
    browser_proc=subprocess.Popen([chromium,'--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
        f'--user-data-dir={tmp/"profile"}',f'--remote-debugging-port={port}','--remote-debugging-address=127.0.0.1',url],stdout=log,stderr=log)
    loader=None
    try:
        with sync_playwright() as p:
            for _ in range(30):
                try:
                    b=p.chromium.connect_over_cdp(f'http://127.0.0.1:{port}',timeout=1000);break
                except Exception as exc: last_error = str(exc); time.sleep(.3)
            else: raise RuntimeError('Chromium CDP unavailable: '+last_error+'\n'+(tmp/'browser.log').read_text(errors='replace')[-4000:])
            ctx=b.contexts[0]; page=ctx.pages[0]
            page.goto(url)
            loader=subprocess.Popen(['node',str(work/'inject/loader.js'),'--port',str(port)],stdout=loader_log,stderr=loader_log)
            def lang(expected, text):
                page.wait_for_function("(p)=>window.__AGY_ZH?.locale===p[0] && document.querySelector('#settings').textContent===p[1]",arg=[expected,text],timeout=15000)
                assert page.locator('#settings').get_attribute('title')==text
                assert page.locator('#shadowlabel').inner_text()==text
                assert page.locator('#message').inner_text()=='Settings'
                assert page.locator('#cli').inner_text()=='Settings'
                assert page.locator('#draft').input_value()=='Keep this draft'
            lang('zh-TW','設定')
            page.get_by_role('button',name='简体中文',exact=True).click(); lang('zh-CN','设置')
            assert page.locator('#projects').inner_text()=='项目'
            page.get_by_role('button',name='English',exact=True).click(); lang('en','Settings')
            page.get_by_role('button',name='繁體中文',exact=True).click(); lang('zh-TW','設定')
            page.get_by_role('button',name='简体中文',exact=True).click(); lang('zh-CN','设置')
            page.reload(); lang('zh-CN','设置')
            # 切換/重新載入時，第二個語言的常用詞維持獨立。
            custom=work/'dictionary/zh-CN/custom.json'
            custom.write_text(json.dumps({'exact':{'Settings':'自定义设置','Custom unseen setting label':'自定义界面'}}),encoding='utf-8')
            lang('zh-CN','自定义设置')
            page.reload(); lang('zh-CN','自定义设置')
            page.wait_for_function("window.__AGY_ZH.syncStatus?.results?.['zh-CN']?.ok===true && window.__AGY_ZH.syncStatus.results['zh-CN'].savedCount===0",timeout=20000)
            page.get_by_role('button',name='繁體中文',exact=True).click(); lang('zh-TW','設定')
            page.locator('[data-agy-zh-ui] button').first.click()
            page.wait_for_function('window.__AGY_ZH.pendingFlush===null',timeout=15000)
            page.wait_for_function("window.__AGY_ZH.syncStatus.results['zh-TW'].ok===true",timeout=15000)
            assert page.locator('#draft').input_value()=='Keep this draft'
            tw=json.loads((work/'missing.zh-TW.json').read_text()); cn=json.loads((work/'missing.zh-CN.json').read_text())
            assert 'Custom unseen setting label' in tw and 'Custom unseen setting label' not in cn
            print('PASS: actual CDP loader; EN/TW/CN switching; shadow DOM + title; preserved input/CLI/chat; persistence; hot reload; per-language missing; protected draft')
    except Exception:
        print((tmp/'loader.log').read_text(errors='replace')[-6000:]);raise
    finally:
        if loader: loader.terminate(); loader.wait(timeout=10)
        browser_proc.terminate(); browser_proc.wait(timeout=10)
        server.shutdown();log.close();loader_log.close()
