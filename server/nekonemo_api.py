#!/usr/bin/env python3
"""
NekoNemo API —— 单服务提供两类数据（纯标准库 + bcrypt，无其他依赖）

  GET  /api/caomao            草猫猫共享计数
  POST /api/caomao/checkin    打卡 +1
  GET  /api/coolapk           酷安实时数据（TTL 缓存，默认 300s）
  GET  /health                健康检查

酷安 API 无 CORS 且需 v3 token 签名，所以由服务端代理并缓存，
前端只请求同源的 /api/coolapk 即可。

环境变量：
  API_HOST (默认 127.0.0.1)  API_PORT (默认 8787)
  CAOMAO_DATA   计数文件（默认 ./counts.json）
  COOLAPK_CACHE 缓存文件（默认 ./coolapk-cache.json）
  COOLAPK_TTL   缓存秒数（默认 300）
  COOLAPK_UID   酷安 UID（默认 22631148）
"""
import base64
import hashlib
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = os.environ.get('API_HOST', '127.0.0.1')
PORT = int(os.environ.get('API_PORT', '8787'))
CAOMAO_DATA = os.environ.get('CAOMAO_DATA', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'counts.json'))
COOLAPK_CACHE = os.environ.get('COOLAPK_CACHE', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'coolapk-cache.json'))
COOLAPK_TTL = int(os.environ.get('COOLAPK_TTL', '300'))
COOLAPK_UID = os.environ.get('COOLAPK_UID', '22631148')

CAOMAO_LOCK = threading.Lock()
COOLAPK_LOCK = threading.Lock()

START = time.time()

# ---------------- 酷安签名（v3） ----------------
APP_ID = 'com.coolapk.market'
APP_CODE = 2604201
AUTH_BLOB_B64 = (
 'VFRCVU9GUXNRMEVsTFVNa1dERWpRU0VzVXlFbUxETkFVeTFEUEZZdUl5MGlNVU01SXpCVUpGY3RNeWtoTVVRMUpTMURPU1V4TXpoUUxWTXdWMDBzSXloU01UUXNXVEZEUkZFd1EwUlZNU1FrVVMwaktTTXRKRGhZTFZRa1VqRXpLU1FzTTBCVkxUUXdVaTAwTlNNc00yQlhMVk1sSkMxRE5GbE5MQ1EwV1RFekxTUXhRMEVoTEVNbElqRXpLRmN3TXowbExpTkVWekVqUFNZdU5Ea2tMRk13Vml4VEtGa3RRemhYTEZNc1dDNGpMU1l0VTJCVFRUQTBMRkV1TXpoVExqTWhJakZETUZNc0kwQlZMQ1FrVUN3ekpTSXNJekJTTUVNOFVDeEVMU0l0STJCUUxVUW9VeTBqTEZNc0l5VWtNRlF3VmswdFJDeFlNVE1sSkM0ME5TRXdVMFJRTEZNaElpMGtOU013VTJCUUxqTmdVeXdqT0ZFc05DeFRMRU13V0N4VUxTRXRJeVJUTEROQkl5MDBKRlpOTVVNc1VEQkVKRmd0TkMwa0xEUWtXQzFETUZNeFJDa2pMVk0wVml4VE1GZ3hJeTBtTFZNeEpTMHpKRlF4TTJCUUxTUTRXVEJETUZNdUkwVWhUU3d6UEZndFJEQlJNRE5FVVMwak9GWXVKRGtsTVNRMFV6QXpOU013UkRra01UTWtWU3hVTUZRdFJDeFlNVE5GSXl4RUxGWXNJelVoTGlRMFYwMHhOQ3hWTENNMFZ5NHpKRlV4TkN4VExGUTRWeTRqWUZZeEpEVWpMVU13VXpGRFBGSXNNMEVsTERNc1ZEQTBPU011TkNrbUxFUWtWaXhFTVNKTkxUTW9VaXd6TEZjdFUwUlFMaVF3VlRGREpTVXdVeWtqTVVNaEl5MHpJU1VzSTBFak1UTXdVUzFVTkZjeFJERWxMVVF0SlM0a05GSXNJemhaVFRCVFlGRXdReVJZTFNNbElTNDBMRmdzVkRSWkxVUW9XVEJEUUZZdFJDeFdMak5FVkRCRE1Ga3RORFVsTEZRNFZTMVVKRmd3TXpSV0xEUTRVVTB3UXkwbUxVUTRXUzFUTVNNc1V5VWlNVU5BVVN4VUxGWXVJMFJVTGlNc1dERkVMRk14STJCUUxWTTBXUzRrT0Zjd00wUlhMVk1vV0MwaktGRXhMQ00wVml4VE5GQXRSRFJXTFVRbEpDMVRKRkF3TkN4Z1lB'
)
STD = b'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'


def _md5(b):
    return hashlib.md5(b).hexdigest()


def _gen_token(ts, dev):
    import bcrypt  # 延迟导入，仅酷安路径需要
    blob = base64.b64decode(AUTH_BLOB_B64)
    idx = ((ts + APP_CODE) % 100) * 4 + 0x80
    seg = base64.b64decode(blob[idx:idx + 0x80]).decode()
    plain = '%s&%s&%s&%s&%s' % (APP_ID, seg, _md5(dev.encode()), ts, APP_CODE)
    pw = _md5(base64.b64encode(plain.encode()))
    src = base64.b64encode(('%x/%s' % (ts, _md5(plain.encode()))).encode()).decode().rstrip('=')
    s = src[:22]
    salt = s[:-1] + chr(STD[(STD.index(s[-1].encode()) - 5) % 64])
    return 'v3' + base64.b64encode(bcrypt.hashpw(pw.encode(), b'$2y$04$' + salt.encode())).decode().rstrip('=')


def _make_token(dev):
    t = int(time.time())
    for off in range(16):
        try:
            return _gen_token(t + off, dev)
        except Exception:
            continue
    raise RuntimeError('token 生成失败（检查系统时间）')


def fetch_coolapk():
    """拉取酷安 user/space，返回精简字段。"""
    dev = 'dashu-' + _md5(b'nomi-device-fixed')
    headers = {
        'User-Agent': 'Dalvik/2.1.0 (Linux; U; Android 16; Pixel 9) +CoolMarket/16.2.0-2604201-universal',
        'X-Requested-With': 'XMLHttpRequest', 'X-Sdk-Int': '36', 'X-Sdk-Locale': 'zh-CN',
        'X-App-Id': 'com.coolapk.market', 'X-App-Version': '16.2.0', 'X-App-Code': '2604201',
        'X-Api-Version': '16', 'X-App-Device': dev, 'X-App-Token': _make_token(dev),
    }
    url = 'https://api.coolapk.com/v6/user/space?uid=' + COOLAPK_UID
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=15) as r:
        data = json.loads(r.read().decode('utf-8', 'replace')).get('data', {})
    if not data.get('uid'):
        raise RuntimeError('user/space 未返回数据')
    prov = (data.get('province') or '').strip()
    city = (data.get('city') or '').strip()
    loc = ' · '.join(x for x in (prov, city) if x)
    return {
        'name': data.get('username') or 'NekoNemo',
        'uid': str(data.get('uid')),
        'url': 'https://www.coolapk.com/u/' + str(data.get('uid')),
        'location': loc,
        'fans': int(data.get('fans') or 0),
        'likes': int(data.get('be_like_num') or 0),
        'feeds': int(data.get('feed') or 0),
        'following': int(data.get('follow') or 0),
        'level': int(data.get('level') or 0),
        'exp': int(data.get('experience') or 0),
        'next_exp': int(data.get('next_level_experience') or 343000),
        'bio': data.get('bio') or '',
        'updated': time.strftime('%Y-%m-%d %H:%M:%S'),
        'fetched_ts': int(time.time()),
    }


def _read_json(path, default=None):
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default if default is not None else {}


def _write_json(path, obj):
    tmp = path + '.tmp'
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False)
    os.replace(tmp, path)


def get_coolapk():
    """带 TTL 缓存的酷安数据。拉取失败返回旧缓存（标记 stale）。"""
    with COOLAPK_LOCK:
        cache = _read_json(COOLAPK_CACHE, {})
        now = int(time.time())
        age = now - int(cache.get('fetched_ts') or 0)
        if cache and age < COOLAPK_TTL:
            return dict(cache, cached=True, age=age)
        try:
            fresh = fetch_coolapk()
            _write_json(COOLAPK_CACHE, fresh)
            return dict(fresh, cached=False, age=0)
        except Exception as e:
            if cache:
                return dict(cache, cached=True, age=age, stale=True, error=str(e))
            return {'error': str(e), 'cached': False}


# ---------------- HTTP ----------------
class Handler(BaseHTTPRequestHandler):
    server_version = 'NekoNemoAPI/1.0'

    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        path = self.path.split('?')[0].rstrip('/') or '/'
        if path == '/health':
            self._json(200, {'ok': True, 'uptime': int(time.time() - START)})
            return
        if path == '/api/caomao':
            with CAOMAO_LOCK:
                data = _read_json(CAOMAO_DATA, {'caomao': 0})
            self._json(200, {'count': int(data.get('caomao', 0))})
            return
        if path == '/api/coolapk':
            self._json(200, get_coolapk())
            return
        self._json(404, {'error': 'not found'})

    def do_POST(self):
        path = self.path.split('?')[0].rstrip('/') or '/'
        try:
            n = int(self.headers.get('Content-Length') or 0)
            if n:
                self.rfile.read(n)
        except Exception:
            pass
        if path == '/api/caomao/checkin':
            # 不限次数，放开点（图一乐，大家开心最重要）
            with CAOMAO_LOCK:
                data = _read_json(CAOMAO_DATA, {'caomao': 0})
                data['caomao'] = int(data.get('caomao', 0)) + 1
                _write_json(CAOMAO_DATA, data)
                count = data['caomao']
            self._json(200, {'count': count})
            return
        self._json(404, {'error': 'not found'})

    def log_message(self, fmt, *args):
        sys.stderr.write('[api] %s\n' % (fmt % args))


def main():
    for p, default in ((CAOMAO_DATA, {'caomao': 0}), (COOLAPK_CACHE, {})):
        if not os.path.exists(p):
            _write_json(p, default)
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    print('NekoNemo API 跑在 http://%s:%d（计数 %s / 缓存 %s TTL %ds）' % (HOST, PORT, CAOMAO_DATA, COOLAPK_CACHE, COOLAPK_TTL), flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print('bye')


if __name__ == '__main__':
    main()
