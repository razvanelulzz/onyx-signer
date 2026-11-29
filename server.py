#!/usr/bin/env python3
"""Onyx development server and opt-in, temporary iOS OTA hosting.

This is a small demonstration server, not a production upload service. Deploy
behind authenticated, rate-limited HTTPS infrastructure before public use.
"""
import json
import hmac
import html
import os
import plistlib
import re
import secrets
import shutil
import tempfile
import threading
import time
import zipfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, quote

ROOT = Path(__file__).resolve().parent
STORE = Path(os.environ.get('ONYX_INSTALL_DIR', str(Path(tempfile.gettempdir()) / 'onyx-installs'))).resolve()
ENABLED = os.getenv('ONYX_ENABLE_INSTALL', '0') == '1'
PUBLISH_TOKEN = os.getenv('ONYX_PUBLISH_TOKEN', '')
BASE = os.getenv('ONYX_PUBLIC_BASE_URL', '').rstrip('/')
TTL = int(os.getenv('ONYX_INSTALL_TTL', '86400'))
MAX_BYTES = int(os.getenv('ONYX_MAX_UPLOAD_BYTES', str(200 * 1024 * 1024)))
MAX_STORED = int(os.getenv('ONYX_MAX_STORED_BYTES', str(1024 * 1024 * 1024)))
MAX_UPLOADS_PER_HOUR = int(os.getenv('ONYX_UPLOADS_PER_HOUR', '20'))
lock = threading.Lock()
recent = []
STORE.mkdir(mode=0o700, parents=True, exist_ok=True)

def prune():
    now = time.time()
    for p in STORE.iterdir():
        if p.is_dir() and re.fullmatch(r'[a-f0-9]{48}', p.name):
            try:
                if now - p.stat().st_mtime > TTL:
                    shutil.rmtree(p, ignore_errors=True)
            except OSError:
                pass

def used_space():
    return sum(p.stat().st_size for p in STORE.glob('*/app.ipa') if p.is_file())

def extract_metadata(path):
    with zipfile.ZipFile(path) as z:
        names = [n for n in z.namelist() if re.fullmatch(r'Payload/[^/]+\.app/Info\.plist', n)]
        if len(names) != 1:
            raise ValueError('The IPA must contain exactly one top-level app Info.plist.')
        info = z.getinfo(names[0])
        if info.file_size > 1024 * 1024:
            raise ValueError('The app Info.plist is too large.')
        plist = plistlib.loads(z.read(info))
        bundle = plist.get('CFBundleIdentifier')
        version = str(plist.get('CFBundleShortVersionString') or plist.get('CFBundleVersion') or '1.0')
        title = plist.get('CFBundleDisplayName') or plist.get('CFBundleName') or 'iOS App'
        if not isinstance(bundle, str) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9.\-]{0,254}', bundle):
            raise ValueError('The IPA has a missing or invalid bundle identifier.')
        if not isinstance(title, str): title = 'iOS App'
        root = names[0][:-len('Info.plist')]
        if root + '_CodeSignature/CodeResources' not in z.namelist():
            raise ValueError('No app code signature resources found. Sign the IPA first.')
        return bundle, version[:128], title[:256]

def public_origin(handler):
    origin = handler.headers.get('Origin', '')
    parsed = urlsplit(origin)
    if parsed.scheme != 'https' or not parsed.netloc or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment:
        raise ValueError('Direct install requires an HTTPS site origin.')
    if BASE:
        allowed = urlsplit(BASE)
        if allowed.scheme != 'https' or not allowed.netloc or allowed.path or allowed.query or allowed.fragment:
            raise ValueError('Server PUBLIC_BASE_URL must be an HTTPS origin without a path.')
        if origin.rstrip('/') != BASE:
            raise ValueError('Origin does not match the configured public URL.')
        return BASE
    # Safe default for a reverse proxy that forwards the original Host header.
    # Production deployments should set ONYX_PUBLIC_BASE_URL explicitly.
    if parsed.netloc.lower() != handler.headers.get('Host', '').lower():
        raise ValueError('Origin and host do not match. Configure ONYX_PUBLIC_BASE_URL.')
    return origin

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def json(self, code, data):
        payload = json.dumps(data).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/api/install/status':
            return self.json(200, {'enabled': ENABLED, 'maxBytes': MAX_BYTES, 'ttlSeconds': TTL, 'requiresToken': bool(PUBLISH_TOKEN)})
        landing = re.fullmatch(r'/install/([a-f0-9]{48})/?', path)
        if landing:
            folder = STORE / landing.group(1)
            try:
                if time.time() - folder.stat().st_mtime > TTL:
                    shutil.rmtree(folder, ignore_errors=True)
                    raise FileNotFoundError()
                with (folder / 'manifest.plist').open('rb') as f:
                    item = plistlib.load(f)['items'][0]
                ipa_url = item['assets'][0]['url']
                title = str(item['metadata'].get('title', 'iOS app'))
                base = ipa_url.rsplit('/', 1)[0]
                install_url = 'itms-services://?action=download-manifest&url=' + quote(base + '/manifest.plist', safe='')
                page = ('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1">'
                        '<meta name="referrer" content="no-referrer"><title>Install app</title>'
                        '<style>body{background:#090909;color:#eee;font:16px system-ui;margin:0;display:grid;place-items:center;min-height:100vh}main{max-width:420px;padding:32px}p{color:#aaa;line-height:1.6}a{display:inline-block;padding:16px 24px;background:#eee;color:#111;border-radius:9px;font-weight:700;text-decoration:none}small{color:#888;line-height:1.5;display:block;margin-top:24px}</style>'
                        '<main><p>ONYX SIGNER · iOS INSTALL</p><h1>' + html.escape(title) + '</h1><p>Open this page in Safari on your iPhone or iPad, then tap below.</p><a href="' + html.escape(install_url, quote=True) + '">Install on iOS ↗</a><small>Links are temporary and may disappear early on free hosting. Installation requires valid Apple signing and provisioning.</small></main></html>').encode()
                self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(page))); self.send_header('Referrer-Policy', 'no-referrer'); self.end_headers(); self.wfile.write(page)
            except (OSError, KeyError, IndexError, plistlib.InvalidFileException):
                self.send_error(404, 'Install link expired or not found')
            return
        match = re.fullmatch(r'/install/([a-f0-9]{48})/(app\.ipa|manifest\.plist)', path)
        if match:
            token, name = match.groups()
            target = STORE / token / name
            try:
                if time.time() - target.parent.stat().st_mtime > TTL:
                    shutil.rmtree(target.parent, ignore_errors=True)
                    raise FileNotFoundError()
                data_size = target.stat().st_size
                start, end = 0, data_size - 1
                requested = self.headers.get('Range')
                status = 200
                if requested:
                    m = re.fullmatch(r'bytes=(\d*)-(\d*)', requested)
                    if not m or (not m.group(1) and not m.group(2)):
                        self.send_response(416); self.send_header('Content-Range', f'bytes */{data_size}'); self.end_headers(); return
                    if m.group(1):
                        start = int(m.group(1)); end = int(m.group(2)) if m.group(2) else end
                    else:
                        start = max(0, data_size - int(m.group(2)))
                    end = min(end, data_size - 1)
                    if start > end or start >= data_size:
                        self.send_response(416); self.send_header('Content-Range', f'bytes */{data_size}'); self.end_headers(); return
                    status = 206
                self.send_response(status)
                self.send_header('Content-Type', 'application/octet-stream' if name.endswith('.ipa') else 'application/xml; charset=utf-8')
                self.send_header('Content-Length', str(end - start + 1))
                self.send_header('Accept-Ranges', 'bytes')
                if status == 206: self.send_header('Content-Range', f'bytes {start}-{end}/{data_size}')
                self.send_header('Content-Disposition', 'inline')
                self.end_headers()
                with target.open('rb') as src:
                    src.seek(start); remaining = end - start + 1
                    while remaining:
                        data = src.read(min(1024 * 1024, remaining))
                        if not data: break
                        self.wfile.write(data); remaining -= len(data)
            except (FileNotFoundError, NotADirectoryError):
                self.send_error(404, 'Install link expired or not found')
            return
        return super().do_GET()
    def do_POST(self):
        if urlsplit(self.path).path != '/api/install': return self.json(404, {'error': 'Not found'})
        if not ENABLED: return self.json(503, {'error': 'Direct install hosting is disabled on this server.'})
        if self.headers.get('X-Onyx-Request') != 'publish': return self.json(403, {'error': 'Invalid request.'})
        if PUBLISH_TOKEN and not hmac.compare_digest(self.headers.get('X-Onyx-Token', '').encode('utf-8'), PUBLISH_TOKEN.encode('utf-8')):
            return self.json(403, {'error': 'Incorrect publishing access code.'})
        try:
            origin = public_origin(self)
            length = int(self.headers.get('Content-Length', '0'))
            if length <= 0 or length > MAX_BYTES:
                return self.json(413, {'error': f'IPA must be between 1 byte and {MAX_BYTES // (1024 * 1024)} MB.'})
        except (ValueError, OverflowError) as e:
            return self.json(400, {'error': str(e)})
        token = secrets.token_hex(24)
        target = STORE / token
        with lock:
            prune()
            now = time.time()
            recent[:] = [t for t in recent if now - t < 3600]
            if len(recent) >= MAX_UPLOADS_PER_HOUR: return self.json(429, {'error':'The hosting upload limit was reached. Try again later.'})
            if used_space() + length > MAX_STORED: return self.json(507, {'error':'Temporary hosting is full. Try again after older links expire.'})
            recent.append(now)
            target.mkdir(mode=0o700)
            try:
                self.connection.settimeout(60)
                with (target / 'app.ipa').open('wb') as out:
                    left = length
                    while left:
                        chunk = self.rfile.read(min(left, 1024 * 1024))
                        if not chunk: raise ValueError('Upload ended before all bytes were received.')
                        out.write(chunk)
                        left -= len(chunk)
                bundle, version, title = extract_metadata(target / 'app.ipa')
                manifest = {'items': [{'assets': [{'kind': 'software-package', 'url': f'{origin}/install/{token}/app.ipa'}], 'metadata': {'bundle-identifier': bundle, 'bundle-version': version, 'kind': 'software', 'title': title}}]}
                with (target / 'manifest.plist').open('wb') as out: plistlib.dump(manifest, out)
                os.utime(target, None)
            except (ValueError, OSError, zipfile.BadZipFile, plistlib.InvalidFileException) as e:
                shutil.rmtree(target, ignore_errors=True)
                return self.json(400, {'error': f'Could not prepare install link: {e}'})
        return self.json(201, {'manifestUrl': f'{origin}/install/{token}/manifest.plist', 'landingUrl': f'{origin}/install/{token}/', 'expiresIn': TTL, 'bundleId': bundle})

def cleaner():
    while True:
        time.sleep(300)
        with lock: prune()

if __name__ == '__main__':
    port = int(os.getenv('PORT', '8001'))
    threading.Thread(target=cleaner, daemon=True).start()
    print(f'Onyx server on port {port}; temporary iOS hosting {"enabled" if ENABLED else "disabled"}', flush=True)
    ThreadingHTTPServer(('0.0.0.0', port), Handler).serve_forever()
