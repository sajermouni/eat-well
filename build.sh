#!/bin/bash
# Builds Eat Well with Ubuntu's own packages: aapt apksigner zipalign dalvik-exchange libandroid-23-java android-framework-res, plus a JDK
set -euo pipefail
cd "$(dirname "$0")"; ROOT="$PWD"; OUT="$ROOT/out"; mkdir -p "$OUT/classes" "$OUT/assets"
RES=/usr/share/android-framework-res/framework-res.apk; JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
rm -r "$OUT/classes" "$OUT/assets"; mkdir -p "$OUT/classes" "$OUT/assets"; cp -r "$ROOT/www" "$OUT/assets/"
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d "$OUT/classes" java/app/eatwell/recipes/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$OUT/classes.dex" "$OUT/classes"
aapt package -f -M AndroidManifest.xml -S res -A "$OUT/assets" -I "$RES" -0 arsc -F "$OUT/raw.apk"
(cd "$OUT" && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 "$OUT/raw.apk" "$OUT/aligned.apk"
if [ ! -f key/eatwell.p12 ]; then mkdir -p key; head -c 24 /dev/urandom | base64 | tr -d '/+=' > key/password.txt
  keytool -genkeypair -keystore key/eatwell.p12 -storetype PKCS12 -alias eatwell -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Eat Well" -storepass:file key/password.txt; fi
apksigner sign --ks key/eatwell.p12 --ks-key-alias eatwell --ks-pass file:key/password.txt --min-sdk-version 26 --out "$OUT/EatWell.apk" "$OUT/aligned.apk"
echo built "$(stat -c %s "$OUT/EatWell.apk")" bytes
