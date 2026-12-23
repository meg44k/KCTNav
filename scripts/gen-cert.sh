#!/usr/bin/env bash
# 開発用の HTTPS 証明書を、今つながっているネットワークの LAN IP 入りで作る。
# スマホは HTTPS でないと現在地(GPS)や方位(コンパス)を使わせてくれないため。
# 認証局(rootCA)は使い回すので、スマホで「この認証局を信頼する」設定は最初の1回だけでよい。
# 証明書は IP アドレスの変化に合わせて毎回作り直す。
set -euo pipefail

# どこから実行しても、リポジトリ直下の certificates/ に作る
cd "$(dirname "$0")/.."
CERT_DIR="certificates"
mkdir -p "$CERT_DIR"

# openssl は成功時にも出力が多いので、失敗したときだけ表示する
quiet() {
  local out
  out="$("$@" 2>&1)" || { printf '%s\n' "$out" >&2; return 1; }
}

# 現在の LAN IP (en0、なければ en1。macOS 用)
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
# SAN = この証明書を使ってよいホスト名・IP の一覧
SAN="DNS:localhost,IP:127.0.0.1,IP:::1"
if [ -z "$IP" ]; then
  echo "[gen-cert] LAN IP を取得できませんでした。localhost 用だけ作ります。" >&2
else
  SAN="$SAN,IP:$IP"
fi

# 認証局は無いときだけ作る (作り直すとスマホの再設定が必要になる)
if [ ! -f "$CERT_DIR/rootCA.pem" ]; then
  echo "[gen-cert] 認証局を新しく作ります"
  quiet openssl req -x509 -newkey rsa:2048 -sha256 -days 3650 -nodes \
    -keyout "$CERT_DIR/rootCA-key.pem" -out "$CERT_DIR/rootCA.pem" \
    -subj "/CN=KCTNav Dev CA/O=KCTNav Dev" \
    -addext "basicConstraints=critical,CA:TRUE,pathlen:0" \
    -addext "keyUsage=critical,keyCertSign,cRLSign"
  # この鍵が漏れると、信頼させたスマホ向けに偽の証明書を作れてしまう
  chmod 600 "$CERT_DIR/rootCA-key.pem"
fi

# サーバー証明書 (期限は397日。長すぎると iOS/Safari が信頼しない)
quiet openssl req -newkey rsa:2048 -nodes \
  -keyout "$CERT_DIR/localhost-key.pem" -out "$CERT_DIR/localhost.csr" \
  -subj "/CN=localhost"
quiet openssl x509 -req -in "$CERT_DIR/localhost.csr" -days 397 -sha256 \
  -CA "$CERT_DIR/rootCA.pem" -CAkey "$CERT_DIR/rootCA-key.pem" -CAcreateserial \
  -out "$CERT_DIR/localhost.pem" \
  -extfile <(printf "subjectAltName=%s\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n" "$SAN")
rm -f "$CERT_DIR/localhost.csr"
chmod 600 "$CERT_DIR/localhost-key.pem"

echo "[gen-cert] SAN: $SAN"
