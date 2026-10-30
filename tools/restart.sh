#!/bin/sh
# Restarts server/main.js detached from the terminal. The old server gets SIGTERM, so it saves before it exits.
# Output goes to logs/server.log (gitignored).
cd "$(dirname "$0")/.." || exit 1
port=${FLOSS_PORT:-3100}
# Run as a task from Floss's Tasks block, the old server stops this script's process group on its way out and closes its output:
# ignore both here; the new server gets them back.
trap '' TERM PIPE

old=$(lsof -t -nP -iTCP:"$port" -sTCP:LISTEN)
if [ -n "$old" ]; then
  kill $old
  for _ in $(seq 1 15); do lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null || break; sleep 1; done
fi

mkdir -p logs
(trap - TERM PIPE; exec nohup node server/main.js > logs/server.log 2>&1 < /dev/null) &
for _ in $(seq 1 10); do curl -s "localhost:$port/" >/dev/null && break; sleep 1; done

new=$(lsof -t -nP -iTCP:"$port" -sTCP:LISTEN)
if [ -z "$new" ]; then echo "Floss server did not start; see logs/server.log" >&2; exit 1; fi
echo "Floss server on http://localhost:$port (pid $new; stop with: kill $new)"
