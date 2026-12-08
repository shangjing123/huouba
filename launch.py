#!/usr/bin/env python3
"""Start the built game and room relay without an install/build step."""
from pathlib import Path
from urllib.request import urlopen
import json
import shutil
import subprocess
import sys
import time
import webbrowser
ROOT=Path(__file__).resolve().parent
LOCAL='http://127.0.0.1:8770'
def find_node():
    candidates=[shutil.which('node'),'/Applications/ChatGPT.app/Contents/Resources/node',str(Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node'),'/opt/homebrew/bin/node','/usr/local/bin/node']
    for candidate in candidates:
        if candidate and Path(candidate).is_file(): return candidate
    raise RuntimeError('未找到 Node.js。请安装 Node.js 20.19 或更新版本。')
def config():
    try:
        with urlopen(LOCAL+'/api/network',timeout=2) as r:
            value=json.load(r)
            return value if value.get('relay') else None
    except Exception: return None
def ensure_server():
    if config(): return None
    if not (ROOT/'dist/index.html').exists(): raise RuntimeError('缺少构建产物，请先运行 npm run build。')
    process=subprocess.Popen([find_node(),'server/relay.mjs'],cwd=ROOT)
    for _ in range(30):
        if config(): return process
        if process.poll() is not None: raise RuntimeError('联机服务未启动，请确认 8770 端口没有被其他程序占用。')
        time.sleep(.15)
    process.terminate()
    raise RuntimeError('联机服务启动超时。')
def main():
    process=ensure_server()
    print('互欧巴已就绪：'+LOCAL,flush=True)
    if '--no-open' not in sys.argv: webbrowser.open(LOCAL)
    if process:
        try: process.wait()
        except KeyboardInterrupt:
            process.terminate();process.wait()
if __name__=='__main__':
    try: main()
    except Exception as e:
        print(str(e),file=sys.stderr);sys.exit(1)
