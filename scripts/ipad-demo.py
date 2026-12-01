#!/usr/bin/env python3
"""Manage this Mac's temporary iPad demo services, independently of the chat.

Usage: python3 scripts/ipad-demo.py {prepare,start,status,stop}
Jobs are loaded for the current login only; no login items or power settings change.
"""
import argparse
import json
import os
from pathlib import Path
import plistlib
import re
import subprocess
import sys
import time
import urllib.request

ROOT = Path('/private/tmp/assoai-ipad-demo')
API = Path('/private/tmp/assoai-ipad-api')
APP = Path('/private/tmp/assoai-ipad-runtime')
NODE = Path.home() / '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node'
DOMAIN = f'gui/{os.getuid()}'
LABELS = {name: f'com.assoai.ipad-demo.{name}' for name in ('api', 'expo', 'awake')}
LAUNCHCTL = '/bin/launchctl'


def run(*args):
    return subprocess.run(args, text=True, capture_output=True)


def job(name):
    result = run(LAUNCHCTL, 'print', f'{DOMAIN}/{LABELS[name]}')
    text = result.stdout
    pid = re.search(r'^\s*pid = (\d+)', text, re.M)
    state = re.search(r'^\s*state = (.+)', text, re.M)
    return {'loaded': result.returncode == 0,
            'pid': int(pid.group(1)) if pid else None,
            'state': state.group(1) if state else 'stopped'}


def get_ip():
    result = run('/usr/sbin/ipconfig', 'getifaddr', 'en0')
    return result.stdout.strip() if result.returncode == 0 else None


def health(url, expected=None):
    try:
        with urllib.request.urlopen(url, timeout=3) as res:
            text = res.read().decode()
            return res.status == 200 and (expected is None or expected in text)
    except Exception:
        return False


def prepare():
    for p in (NODE, API / 'server.js', APP / 'node_modules/expo/bin/cli'):
        if not p.exists():
            raise RuntimeError(f'시연 환경 파일이 없습니다: {p}')
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    (ROOT / 'logs').mkdir(exist_ok=True)
    wrapper = ROOT / 'run-expo.sh'
    wrapper.write_text('''#!/bin/sh
set -eu
demo_ip=$(/usr/sbin/ipconfig getifaddr en0) || {
  echo "Wi-Fi IPv4 address unavailable; launchd will retry." >&2
  exit 1
}
export REACT_NATIVE_PACKAGER_HOSTNAME="$demo_ip"
export EXPO_PUBLIC_AI_API_URL="http://$demo_ip:3001/api/ai"
export EXPO_NO_TELEMETRY=1
export CI=1
echo "Starting iPad demo at exp://$demo_ip:8081"
exec "$DEMO_NODE" node_modules/expo/bin/cli start --go --lan --port 8081
''')
    wrapper.chmod(0o700)
    commands = {
        'api': ([str(NODE), 'server.js'], str(API)),
        'expo': (['/bin/sh', str(wrapper)], str(APP)),
        'awake': (['/usr/bin/caffeinate', '-i', '-s'], str(ROOT)),
    }
    for name, (argv, cwd) in commands.items():
        data = {
            'Label': LABELS[name], 'ProgramArguments': argv,
            'WorkingDirectory': cwd, 'RunAtLoad': True, 'KeepAlive': True,
            'ThrottleInterval': 10, 'ExitTimeOut': 15,
            'ProcessType': 'Interactive',
            'EnvironmentVariables': {
                'PATH': f'{NODE.parent}:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin',
                'DEMO_NODE': str(NODE), 'PORT': '3001',
            },
            'StandardOutPath': str(ROOT / 'logs' / f'{name}.log'),
            'StandardErrorPath': str(ROOT / 'logs' / f'{name}.error.log'),
        }
        path = ROOT / f'{LABELS[name]}.plist'
        with path.open('wb') as stream:
            plistlib.dump(data, stream)
        path.chmod(0o600)
        result = run('/usr/bin/plutil', '-lint', str(path))
        if result.returncode:
            raise RuntimeError(result.stdout + result.stderr)


def status():
    result = {'wifi_ip': get_ip(), 'services': {name: job(name) for name in LABELS},
              'api_healthy': health('http://127.0.0.1:3001/health', '"ok"'),
              'expo_healthy': health('http://127.0.0.1:8081/status', 'packager-status:running'),
              'log_directory': str(ROOT / 'logs')}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return result


def start():
    prepare()
    # Never kill an unrelated process that happens to use a demo port.
    for name, port in (('api', 3001), ('expo', 8081)):
        if not job(name)['loaded']:
            result = run('/usr/sbin/lsof', '-nP', f'-iTCP:{port}', '-sTCP:LISTEN')
            if result.returncode == 0 and result.stdout.strip():
                raise RuntimeError(f'{port} 포트가 이미 사용 중입니다. 기존 시연 서버를 먼저 중지하세요.')
    added = []
    try:
        for name in LABELS:
            if job(name)['loaded']:
                continue
            path = ROOT / f'{LABELS[name]}.plist'
            result = run(LAUNCHCTL, 'bootstrap', DOMAIN, str(path))
            if result.returncode:
                raise RuntimeError(f'{name}: {result.stderr.strip()}')
            added.append(name)
        for _ in range(25):
            if (health('http://127.0.0.1:3001/health', '"ok"') and
                    health('http://127.0.0.1:8081/status', 'packager-status:running') and
                    job('awake')['pid']):
                status()
                return
            time.sleep(1)
        raise RuntimeError(f'시연 서버 준비 시간이 초과되었습니다. 로그: {ROOT / "logs"}')
    except Exception:
        for name in reversed(added):
            run(LAUNCHCTL, 'bootout', f'{DOMAIN}/{LABELS[name]}')
        raise


def stop():
    errors = []
    for name in reversed(LABELS):
        if job(name)['loaded']:
            result = run(LAUNCHCTL, 'bootout', f'{DOMAIN}/{LABELS[name]}')
            if result.returncode:
                errors.append(f'{name}: {result.stderr.strip()}')
    if errors:
        raise RuntimeError('\n'.join(errors))
    print('시연 서버 자동 재시작과 잠자기 방지를 해제했습니다.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('prepare', 'start', 'status', 'stop'))
    args = parser.parse_args()
    try:
        {'prepare': prepare, 'start': start, 'status': status, 'stop': stop}[args.action]()
    except Exception as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
