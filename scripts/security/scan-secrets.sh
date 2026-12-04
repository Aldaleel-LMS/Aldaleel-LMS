#!/usr/bin/env bash
# Fails when a secret-looking value is committed or shipped to the browser.
# Usage: scripts/security/scan-secrets.sh   (run after `pnpm build` to include the public bundle)
set -u
fail=0
PATTERNS='sk-ant-[A-Za-z0-9_-]{20,}|sb_secret_[A-Za-z0-9_-]{10,}|SERVICE_ROLE_KEY=[A-Za-z0-9._-]{10,}|eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}|re_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}'

echo "1/3 Tracked files"
files=$(git ls-files | grep -vE '^(pnpm-lock\.yaml|scripts/security/scan-secrets\.sh|supabase/(migrations|tests)/|docs/|tests/)')
if [ -n "$files" ] && echo "$files" | xargs grep -nEI "$PATTERNS" 2>/dev/null; then
  echo "FAIL: secret-looking value in tracked files"; fail=1
fi

echo "2/3 NEXT_PUBLIC_ variable names"
if git ls-files | xargs grep -hoE 'NEXT_PUBLIC_[A-Z0-9_]+' 2>/dev/null | sort -u | grep -E 'SECRET|SERVICE|PRIVATE|PASSWORD|TOKEN|API_KEY'; then
  echo "FAIL: a NEXT_PUBLIC_ variable looks like a secret"; fail=1
fi

echo "3/3 Public bundle (.next/static)"
if [ -d .next/static ]; then
  if grep -rEIl "$PATTERNS" .next/static 2>/dev/null; then
    echo "FAIL: secret-looking value in the public bundle"; fail=1
  fi
else
  echo "skipped (no build)"
fi
[ "$fail" -eq 0 ] && echo "OK: no secrets found"
exit "$fail"
