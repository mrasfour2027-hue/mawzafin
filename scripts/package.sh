#!/bin/bash
# Build the standalone zip the deploy side publishes.
# usage: package.sh <tag> <versionCode> <versionName> <notes>
# The landing page is taken from /downloads/landing (kept in step with the live one),
# never from the previous zip, so the install button, the MediaFire line and the
# install guide can never silently revert.
set -e
TAG=$1; VCODE=$2; VNAME=$3; NOTES=${4:-}
ZIP=/downloads/mawzafin-standalone-$TAG.zip
rm -rf /tmp/pkg && mkdir -p /tmp/pkg && cd /tmp/pkg
cp -a /downloads/landing/. .
rm -rf app && cp -a /downloads/mawzafin-app/dist app
cp /downloads/mawzafin.apk mawzafin.apk
TAG="$TAG" VCODE="$VCODE" VNAME="$VNAME" NOTES="$NOTES" python3 - <<'PY'
import json, hashlib, os, datetime
apk = '/downloads/mawzafin.apk'
now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=2)))
v = {
    "versionCode": int(os.environ['VCODE']),
    "versionName": os.environ['VNAME'],
    "apkUrl": "https://mawzafin.surge.sh/mawzafin.apk",
    "size": os.path.getsize(apk),
    "sha256": hashlib.sha256(open(apk, 'rb').read()).hexdigest(),
    "published": now.isoformat(timespec='seconds'),
    "notes": os.environ.get('NOTES', ''),
}
body = json.dumps(v, ensure_ascii=False, indent=2) + "\n"
for path in ('/tmp/pkg/version.json', '/tmp/pkg/app/version.json'):
    open(path, 'w', encoding='utf-8').write(body)
print(json.dumps({k: v[k] for k in ('versionCode', 'versionName', 'size', 'sha256')}, ensure_ascii=False))
PY
rm -f "$ZIP"; zip -qr "$ZIP" . -x '*.DS_Store'
echo "zip: $ZIP"
unzip -l "$ZIP" | grep -E 'index.html|version.json|mawzafin.apk|app/index.html'
