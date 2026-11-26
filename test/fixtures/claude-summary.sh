#!/bin/sh
# Stand-in for claude in summary tests: reads the transcript, answers like `claude -p --output-format json`.
# SUMMARY_OUT is the reply; SUMMARY_SLEEP delays it (seconds); SUMMARY_FAIL makes it fail as a logged-out CLI does; MARK, if set, gets one line of args per run.
cat > /dev/null
[ -n "$SUMMARY_SLEEP" ] && sleep "$SUMMARY_SLEEP"
[ -n "$MARK" ] && echo "$@" >> "$MARK"
if [ -n "$SUMMARY_FAIL" ]; then echo '{"type":"result","is_error":true,"result":"Not logged in"}'; exit 1; fi
printf '{"type":"result","is_error":false,"result":"%s"}\n' "$SUMMARY_OUT"
