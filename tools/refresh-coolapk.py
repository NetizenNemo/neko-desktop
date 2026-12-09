#!/usr/bin/env python3
"""
刷新酷安数据 → 更新 src/coolapk-live.js（粉丝/等级实时）。

酷安 API 无 CORS 且需 v3 token 签名，浏览器无法直连；用本脚本定时拉取并生成静态数据。

用法：
  python tools/refresh-coolapk.py
挂 cron 每天刷新：
  0 8 * * * cd /path/homepage-chromeos && python tools/refresh-coolapk.py
"""
import base64, hashlib, time, urllib.request, urllib.error, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.dirname(HERE)
OUT = os.path.join(SRC, 'src', 'coolapk-live.js')

APP_ID = 'com.coolapk.market'
APP_CODE = 2604201
AUTH_BLOB_B64 = (
 'VFRCVU9GUXNRMEVsTFVNa1dERWpRU0VzVXlFbUxETkFVeTFEUEZZdUl5MGlNVU01SXpCVUpGY3RNeWtoTVVRMUpTMURPU1V4TXpoUUxWTXdWMDBzSXloU01UUXNXVEZEUkZFd1EwUlZNU1FrVVMwaktTTXRKRGhZTFZRa1VqRXpLU1FzTTBCVkxUUXdVaTAwTlNNc00yQlhMVk1sSkMxRE5GbE5MQ1EwV1RFekxTUXhRMEVoTEVNbElqRXpLRmN3TXowbExpTkVWekVqUFNZdU5Ea2tMRk13Vml4VEtGa3RRemhYTEZNc1dDNGpMU1l0VTJCVFRUQTBMRkV1TXpoVExqTWhJakZETUZNc0kwQlZMQ1FrVUN3ekpTSXNJekJTTUVNOFVDeEVMU0l0STJCUUxVUW9VeTBqTEZNc0l5VWtNRlF3VmswdFJDeFlNVE1sSkM0ME5TRXdVMFJRTEZNaElpMGtOU013VTJCUUxqTmdVeXdqT0ZFc05DeFRMRU13V0N4VUxTRXRJeVJUTEROQkl5MDBKRlpOTVVNc1VEQkVKRmd0TkMwa0xEUWtXQzFETUZNeFJDa2pMVk0wVml4VE1GZ3hJeTBtTFZNeEpTMHpKRlF4TTJCUUxTUTRXVEJETUZNdUkwVWhUU3d6UEZndFJEQlJNRE5FVVMwak9GWXVKRGtsTVNRMFV6QXpOU013UkRra01UTWtWU3hVTUZRdFJDeFlNVE5GSXl4RUxGWXNJelVoTGlRMFYwMHhOQ3hWTENNMFZ5NHpKRlV4TkN4VExGUTRWeTRqWUZZeEpEVWpMVU13VXpGRFBGSXNNMEVsTERNc1ZEQTBPU011TkNrbUxFUWtWaXhFTVNKTkxUTW9VaXd6TEZjdFUwUlFMaVF3VlRGREpTVXdVeWtqTVVNaEl5MHpJU1VzSTBFak1UTXdVUzFVTkZjeFJERWxMVVF0SlM0a05GSXNJemhaVFRCVFlGRXdReVJZTFNNbElTNDBMRmdzVkRSWkxVUW9XVEJEUUZZdFJDeFdMak5FVkRCRE1Ga3RORFVsTEZRNFZTMVVKRmd3TXpSV0xEUTRVVTB3UXkwbUxVUTRXUzFUTVNNc1V5VWlNVU5BVVN4VUxGWXVJMFJVTGlNc1dERkVMRk14STJCUUxWTTBXUzRrT0Zjd00wUlhMVk1vV0MwaktGRXhMQ00wVml4VE5GQXRSRFJXTFVRbEpDMVRKRkF3TkN4Z1lB'
)
STD = b'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
try:
    import bcrypt
except ImportError:
    raise SystemExit('需要 bcrypt：pip install bcrypt')

def md5h(b): return hashlib.md5(b).hexdigest()

def gen_token(ts, dev):
    blob = base64.b64decode(AUTH_BLOB_B64)
    idx = ((ts + APP_CODE) % 100) * 4 + 0x80
    seg = base64.b64decode(blob[idx:idx+0x80]).decode()
    plain = f'{APP_ID}&{seg}&{md5h(dev.encode())}&{ts}&{APP_CODE}'
    pw = md5h(base64.b64encode(plain.encode()))
    src = base64.b64encode(f'{ts:x}/{md5h(plain.encode())}'.encode()).decode().rstrip('=')
    s = src[:22]
    salt = s[:-1] + chr(STD[(STD.index(s[-1].encode()) - 5) % 64])
    return 'v3' + base64.b64encode(bcrypt.hashpw(pw.encode(), b'$2y$04$' + salt.encode())).decode().rstrip('=')

def make_token(dev):
    t = int(time.time())
    for off in range(16):
        try: return gen_token(t + off, dev)
        except Exception: pass
    raise RuntimeError('token 生成失败，检查系统时间')

def fetch():
    dev = 'dashu-' + md5h(b'nomi-device-fixed')
    h = {
        'User-Agent': 'Dalvik/2.1.0 (Linux; U; Android 16; Pixel 9) +CoolMarket/16.2.0-2604201-universal',
        'X-Requested-With': 'XMLHttpRequest', 'X-Sdk-Int': '36', 'X-Sdk-Locale': 'zh-CN',
        'X-App-Id': 'com.coolapk.market', 'X-App-Version': '16.2.0', 'X-App-Code': '2604201',
        'X-Api-Version': '16', 'X-App-Device': dev, 'X-App-Token': make_token(dev),
    }
    req = urllib.request.Request('https://api.coolapk.com/v6/user/space?uid=22631148', headers=h)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode('utf-8', 'replace')).get('data', {})

def main():
    d = fetch()
    if not d.get('uid'):
        raise SystemExit('user/space 未返回数据')
    payload = {
        'name': d.get('username', 'NekoNemo'),
        'uid': str(d.get('uid', '22631148')),
        'url': 'https://www.coolapk.com/u/22631148',
        'location': (d.get('province', '') + ' · ' + d.get('city', '')).strip(' ·'),
        'fans': int(d.get('fans', 0)),
        'likes': int(d.get('be_like_num', 0)),
        'feeds': int(d.get('feed', 0)),
        'following': int(d.get('follow', 0)),
        'level': int(d.get('level', 0)),
        'exp': int(d.get('experience', 0)),
        'next_exp': int(d.get('next_level_experience', 343000)),
        'bio': d.get('bio', ''),
        'updated': time.strftime('%Y-%m-%d %H:%M:%S'),
    }
    js = '/* 酷安 API 快照，由 tools/refresh-coolapk.py 生成 */\nexport const COOLAPK_LIVE = '
    js += json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + ';\n'
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(js)
    print(f'✓ 已更新 {OUT}')
    print(f"  粉丝 {payload['fans']:,} · 获赞 {payload['likes']:,} · 动态 {payload['feeds']} · LV{payload['level']}")
    print(f"  时间 {payload['updated']}")

if __name__ == '__main__':
    main()
