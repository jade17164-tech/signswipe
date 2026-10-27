#!/usr/bin/env bash
# Builds app-android/out/SignSwipe.apk from design/SignSwipe_prototype.html, its photos and voice files.
# Needs only the Android SDK (platform android-34, build-tools 34.0.0) and a JDK 11+; no Gradle.
# usage: bash app-android/build.sh
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}"
BT="$SDK/build-tools/34.0.0"
JAR="$SDK/platforms/android-34/android.jar"
OUT=out
rm -rf "$OUT" && mkdir -p "$OUT/classes" "$OUT/assets/photos" "$OUT/assets/audio"

# web app: the same page the browser and the artifact use
cp ../design/SignSwipe_prototype.html "$OUT/assets/index.html"
cp ../design/photos/*.jpg "$OUT/assets/photos/"
cp -r ../design/audio/typecast "$OUT/assets/audio/"

"$BT/aapt2.exe" compile --dir res -o "$OUT/res.zip"
"$BT/aapt2.exe" link -o "$OUT/base.apk" -I "$JAR" --manifest AndroidManifest.xml "$OUT/res.zip" --java "$OUT/gen" --auto-add-overlay
javac -nowarn -Xlint:-options -Xlint:-deprecation -source 8 -target 8 -encoding UTF-8 -bootclasspath "$JAR" -d "$OUT/classes" src/kr/signswipe/app/*.java "$OUT/gen/kr/signswipe/app/R.java"
cmd //c "$BT\\d8.bat" --min-api 24 --lib "$JAR" --output "$OUT" $(find "$OUT/classes" -name '*.class')
# aapt2 on Windows can't open the Korean voice file names, so assets and code go in with Python (photos/voice stored, not compressed)
python - "$OUT" <<'PY'
import sys, os, zipfile, shutil
out = sys.argv[1]; shutil.copy(f"{out}/base.apk", f"{out}/unsigned.apk")
with zipfile.ZipFile(f"{out}/unsigned.apk", "a") as z:
    z.write(f"{out}/classes.dex", "classes.dex", zipfile.ZIP_DEFLATED)
    for root, _, files in os.walk(f"{out}/assets"):
        for f in files:
            src = os.path.join(root, f); arc = "assets/" + os.path.relpath(src, f"{out}/assets").replace(os.sep, "/")
            z.write(src, arc, zipfile.ZIP_STORED if f.endswith((".jpg", ".mp3")) else zipfile.ZIP_DEFLATED)
PY
"$BT/zipalign.exe" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

# debug key so the APK installs; not for a store release
KS=debug.keystore
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass android -keypass android -alias signswipe -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=SignSwipe Debug" >/dev/null
cmd //c "$BT\\apksigner.bat" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android --out "$OUT/SignSwipe.apk" "$OUT/aligned.apk"
cmd //c "$BT\\apksigner.bat" verify "$OUT/SignSwipe.apk"
ls -la "$OUT/SignSwipe.apk"
