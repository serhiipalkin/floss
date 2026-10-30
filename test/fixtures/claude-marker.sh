#!/bin/sh
# Stand-in for claude in tests that must prove no agent process starts: records any agent spawn (one with --mcp-config) and exits.
for a in "$@"; do [ "$a" = "--mcp-config" ] && echo "$@" >> "$MARK"; done
exit 0
