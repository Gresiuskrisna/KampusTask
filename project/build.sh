#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tools=${TOOLS:-"$ANDROID_HOME/build-tools/35.0.0"}
platform=${PLATFORM:-"$ANDROID_HOME/platforms/android-35/android.jar"}
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
mkdir -p "$out"/{gen,classes,dex}
"$tools/aapt2" compile --dir res -o "$out/res.zip"
"$tools/aapt2" link -I "$platform" --java "$out/gen" --manifest AndroidManifest.xml -A assets -o "$out/base.apk" "$out/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -Xlint:-options -classpath "$platform" -d "$out/classes" src/*.java "$out/gen/id/kampustask/personal/R.java"
"$tools/d8" --min-api 26 --lib "$platform" --output "$out/dex" "$out"/classes/id/kampustask/personal/*.class
zip -jq "$out/base.apk" "$out/dex/classes.dex"
"$tools/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KT_PASSWORD --out ../KampusTask-3.apk "$out/aligned.apk"
"$tools/apksigner" verify --verbose ../KampusTask-3.apk

