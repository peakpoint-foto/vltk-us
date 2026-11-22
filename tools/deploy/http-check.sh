#!/usr/bin/env bash
# Helpers kiểm HTTP fail-closed. Source từ prod-candidate-5.sh.
probe(){ curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@" || echo "ERR$?"; }
laMaHttp(){ case "$1" in [1-5][0-9][0-9]) return 0 ;; *) return 1 ;; esac; }
check(){ ten="$1"; mong="$2"; shift 2; got=$(probe "$@"); echo "$ten -> $got (expect $mong)"; [ "$got" = "$mong" ] || { echo "FAIL: $ten"; FAIL=1; }; }
check_not(){
  ten="$1"; cam="$2"; shift 2; got=$(probe "$@")
  echo "$ten -> $got (expect not $cam)"
  if laMaHttp "$got" && [ "$got" != "$cam" ]; then return 0; fi
  echo "FAIL: $ten"; FAIL=1
}
