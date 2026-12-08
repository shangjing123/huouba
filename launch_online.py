#!/usr/bin/env python3
"""Create a temporary HTTPS entry with the official Cloudflare CLI."""
from pathlib import Path
from urllib.request import urlopen
import platform
import re
import shutil
import subprocess
import sys
import tarfile
import webbrowser
from launch import ROOT,LOCAL,config,ensure_server

def cloudflared():
    system=shutil.which('cloudflared')
    if system: return system
    runtime=ROOT/'.runtime';runtime.mkdir(exist_ok=True)
    binary=runtime/'cloudflared'
    if binary.exists(): return str(binary)
    if sys.platform!='darwin': raise RuntimeError('请从 Cloudflare 官方安装 cloudflared，然后重试。')
    arch='arm64' if platform.machine()=='arm64' else 'amd64'
    url=f'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-{arch}.tgz'
    print('正在下载 Cloudflare 官方联机工具…',flush=True)
    archive=runtime/'cloudflared.tgz'
    with urlopen(url,timeout=90) as response,archive.open('wb') as output: shutil.copyfileobj(response,output)
    with tarfile.open(archive,'r:gz') as tar:
        member=next(m for m in tar.getmembers() if Path(m.name).name=='cloudflared' and m.isfile())
        with tar.extractfile(member) as source,binary.open('wb') as output: shutil.copyfileobj(source,output)
    binary.chmod(0o755)
    return str(binary)

def online_alive(url):
    if not url.startswith('https://'): return False
    try:
        with urlopen(url+'/api/network',timeout=5) as response: return b'"relay":true' in response.read(4096)
    except Exception: return False

def main():
    (ROOT/'.runtime').mkdir(exist_ok=True)
    service=ensure_server();existing=(config() or {}).get('publicURL','')
    if online_alive(existing):
        print('联机入口已运行：'+existing,flush=True)
        if '--no-open' not in sys.argv: webbrowser.open(existing)
        return
    tunnel=None
    try:
        tunnel=subprocess.Popen([cloudflared(),'tunnel','--url',LOCAL,'--no-autoupdate','--protocol','http2'],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
        published=False
        for line in tunnel.stdout:
            print(line.rstrip(),flush=True)
            found=re.search(r'https://[a-z0-9-]+\.trycloudflare\.com',line)
            if found and not published:
                url=found.group(0);(ROOT/'.runtime/public-url.txt').write_text(url+'\n');published=True
                print('\n两台电脑都打开：'+url+'\n房主创建房间，复制邀请链接给另一方。\n保持本窗口开启；关闭后临时网址会失效。\n',flush=True)
            if published and 'Registered tunnel connection' in line:
                if '--no-open' not in sys.argv: webbrowser.open(url)
                break
        if not published: raise RuntimeError('HTTPS 入口创建失败，请检查网络后重试。')
        for line in tunnel.stdout:
            if 'ERR ' in line: print(line.rstrip(),flush=True)
        tunnel.wait()
    except KeyboardInterrupt: pass
    finally:
        if tunnel and tunnel.poll() is None: tunnel.terminate();tunnel.wait()
        if service and service.poll() is None: service.terminate();service.wait()
if __name__=='__main__':
    try: main()
    except Exception as e: print(str(e),file=sys.stderr);sys.exit(1)
