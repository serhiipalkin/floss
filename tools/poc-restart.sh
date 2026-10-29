#!/bin/sh
# Restarts poc/server.js detached from the terminal. The old server gets SIGTERM, so it saves before it exits.
# Output goes to poc/logs/server.log (gitignored).
cd "$(dirname "$0")/.." || exit 1
port=${POC_PORT:-3100}
# Run as a task from the POC's Tasks block, the old server stops this script's process group on its way out and closes its output:
# ignore both here; the new server gets them back.
trap '' TERM PIPE

old=$(lsof -t -nP -iTCP:"$port" -sTCP:LISTEN)
if [ -n "$old" ]; then
  kill $old
  for _ in $(seq 1 15); do lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null || break; sleep 1; done
fi

mkdir -p poc/logs
(trap - TERM PIPE; exec nohup node poc/server.js > poc/logs/server.log 2>&1 < /dev/null) &
for _ in $(seq 1 10); do curl -s "localhost:$port/" >/dev/null && break; sleep 1; done

new=$(lsof -t -nP -iTCP:"$port" -sTCP:LISTEN)
if [ -z "$new" ]; then echo "POC server did not start; see poc/logs/server.log" >&2; exit 1; fi
echo "POC server on http://localhost:$port (pid $new; stop with: kill $new)"
