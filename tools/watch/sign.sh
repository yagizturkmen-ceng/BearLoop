#!/usr/bin/env bash
# BearLoop - lite .bin'i imzalayıp DevEco Assistant'ın kabul ettiği .hap'a sarar.
# İmza dosyaları ve şifre repoda DEĞİL; ortam değişkenleriyle verilir:
#   SIGN_DIR (bearloop.p12, bearloop.cer, bearloop-debug.p7b), SIGN_PASS, SIGN_TOOL (hapsigntoolv2.jar)
# Kullanım: tools/watch/sign.sh entry-default.hap BearLoop.hap
set -euo pipefail
: "${SIGN_DIR:?}" "${SIGN_PASS:?}" "${SIGN_TOOL:?}"
tmp=$(mktemp -d)
python3 "$(dirname "$0")/mkhap.py" "$1" "$tmp/u.bin" 1
java -jar "$SIGN_TOOL" sign -mode binlocaljks -privatekey bearloop \
  -inputFile "$tmp/u.bin" -outputFile "$tmp/signed.bin" \
  -keystore "$SIGN_DIR/bearloop.p12" -keystorepasswd "$SIGN_PASS" -keyaliaspasswd "$SIGN_PASS" \
  -certpath "$SIGN_DIR/bearloop.cer" -profile "$SIGN_DIR/bearloop-debug.p7b" -profileSigned 1 -signAlg SHA256withECDSA
(cd "$tmp" && zip -q -0 out.hap signed.bin)
mv "$tmp/out.hap" "$2"
echo "$2"
