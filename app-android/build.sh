#!/usr/bin/env bash
# Builds SignSwipe.apk (project root) with Gradle: the web app from design/, photos, voices and ML Kit text recognition.
# Needs JDK 17+ (JAVA_HOME) and the Android SDK (ANDROID_HOME, default %LOCALAPPDATA%/Android/Sdk).
# usage: bash app-android/build.sh
set -euo pipefail
cd "$(dirname "$0")"
export ANDROID_HOME="${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}"
export JAVA_HOME="$(cygpath -w "${SIGNSWIPE_JDK:-/c/Program Files/Java/jdk-21}")"   # AGP needs JDK 17+; the PC default here is 11
GRADLE="${GRADLE:-$(ls -d ~/.gradle/wrapper/dists/gradle-8.14-all/*/gradle-8.14/bin/gradle.bat | head -1)}"
echo "sdk.dir=$(cygpath -m "$ANDROID_HOME")" > local.properties
cmd //c "$(cygpath -w "$GRADLE")" --no-daemon -q assembleRelease
cp build/outputs/apk/release/app-android-release.apk ../SignSwipe.apk 2>/dev/null || cp build/outputs/apk/release/*.apk ../SignSwipe.apk
ls -la ../SignSwipe.apk
