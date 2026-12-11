#!/usr/bin/env bash
set -euo pipefail
host="${1:?usage: bash verify-pqc.sh direct-origin-host}"
# OpenSSL >=3.5. Test direct origin, not the CDN; this does not attest browser sessions.
good="$(openssl s_client -connect "$host:443" -servername "$host" -verify_hostname "$host" -verify_return_error -tls1_3 -groups X25519MLKEM768 -brief </dev/null 2>&1)"
printf '%s\n' "$good"
grep -qi 'X25519MLKEM768' <<<"$good"
if openssl s_client -connect "$host:443" -servername "$host" -tls1_3 -groups X25519 -brief </dev/null >/dev/null 2>&1; then
  echo 'FAIL: classical-only connection accepted' >&2; exit 1
fi
echo 'PASS: hybrid group negotiated; classical-only handshake rejected'
