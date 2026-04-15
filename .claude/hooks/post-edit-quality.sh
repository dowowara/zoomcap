#!/usr/bin/env bash
set -euo pipefail

INPUT=$(cat)
FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty' 2>/dev/null || echo "")

if [[ "$FILE" != *.ts && "$FILE" != *.tsx ]]; then
  exit 0
fi

# TypeScript check
TS_ERRORS=$(npx tsc --noEmit 2>&1 | grep "error TS" | head -5 || true)
if [ -n "$TS_ERRORS" ]; then
  echo "TypeScript-Fehler:"
  echo "$TS_ERRORS"
else
  echo "TypeScript OK"
fi
