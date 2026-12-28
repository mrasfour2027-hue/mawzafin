#!/bin/bash
# Build the hardened push build (1.21 / 23) in /tmp/apk-128. The live APK in /downloads is untouched.
set -e
cd /tmp/apk-128
BT=/tmp/sdk/build-tools/34.0.0
AJ=/tmp/sdk/platforms/android-34/android.jar
LIBS=/downloads/fcm/libs
export PATH=/tmp/jdk/bin:$PATH
rm -rf obj dexout gen compiled.zip aarres-*.zip base.apk aligned.apk mawzafin.apk mawzafin.apk.idsig
mkdir -p obj dexout gen
$BT/aapt2 compile --dir res -o compiled.zip
i=0
RESZIPS=""
for d in /downloads/fcm/aar-res/*/res; do
  i=$((i+1))
  $BT/aapt2 compile --dir "$d" -o "aarres-$i.zip"
  RESZIPS="$RESZIPS aarres-$i.zip"
done
$BT/aapt2 link -o base.apk -I "$AJ" --manifest AndroidManifest.xml compiled.zip $RESZIPS \
  --java gen --min-sdk-version 24 --target-sdk-version 34 --auto-add-overlay
javac -encoding UTF-8 -source 8 -target 8 -nowarn -bootclasspath "$AJ" \
  -cp "$AJ:$LIBS/*" -d obj $(find java gen -name '*.java')
$BT/d8 --lib "$AJ" --min-api 24 --output dexout $(find obj -name '*.class') $(ls $LIBS/*.jar)
cd dexout
for f in classes*.dex; do zip -q ../base.apk "$f"; done
cd ..
$BT/zipalign -f 4 base.apk aligned.apk
$BT/apksigner sign --ks YOUR-KEYSTORE.jks --ks-pass pass:YOUR-STORE-PASSWORD --key-pass pass:YOUR-KEY-PASSWORD --ks-key-alias mawzafin --out mawzafin-1.28-test.apk aligned.apk
$BT/apksigner verify --print-certs mawzafin-1.28-test.apk | head -4
ls -l mawzafin-1.28-test.apk
echo BUILD_OK
