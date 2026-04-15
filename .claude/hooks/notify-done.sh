#!/usr/bin/env bash
if [[ "$OSTYPE" == "darwin"* ]]; then
  osascript -e 'display notification "ZoomCap: Claude fertig!" with title "Claude Code" sound name "Glass"' 2>/dev/null || true
fi
exit 0
