#!/bin/bash
# All tests, a few files at a time on all four processors. All of them run even when some fail.
mkdir -p out /tmp/c; ls tests/*.test.ts* | sort > /tmp/c/files
xargs -a /tmp/c/files -P 4 -n 4 bash -c 'l=$(mktemp /tmp/c/part.XXXXXX); bun test --timeout 60000 "$@" > "$l" 2>&1 || { touch /tmp/c/bad; echo "NOT ALL PASS: $*" >> "$l"; }' _
cat /tmp/c/part.* > out/tests.log
sum() { grep -hE "^ *[0-9]+ $1$" out/tests.log | awk '{s+=$1} END {print s+0}'; }
{
  echo "tests: $(sum pass) pass, $(sum fail) fail, $(grep -hoE "across [0-9]+ files?" out/tests.log | awk '{s+=$2} END {print s+0}') of $(wc -l < /tmp/c/files) files"
  grep -hE "^\(fail\)" out/tests.log | sort -u
  for l in /tmp/c/part.*; do grep -q "^NOT ALL PASS" "$l" && { grep -hE "^NOT ALL PASS" "$l"; grep -hE -B2 -A12 "^error" "$l" | head -40; }; done
} | tee out/summary.txt
[ ! -e /tmp/c/bad ]
