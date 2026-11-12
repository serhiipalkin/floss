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
# In its own session (detached: setsid), so the terminal that ran this script can close without taking the server along: when it does
# it hangs up its session, and nohup can't help, since node resets SIGHUP to the default (exit) when it starts.
node -e "const fs = require('fs'), o = fs.openSync('logs/server.log', 'w');
require('child_process').spawn(process.execPath, ['server/main.js'], { detached: true, stdio: ['ignore', o, o] }).unref();"
for _ in $(seq 1 10); do curl -s "localhost:$port/" >/dev/null && break; sleep 1; done

new=$(lsof -t -nP -iTCP:"$port" -sTCP:LISTEN)
if [ -z "$new" ]; then echo "Floss server did not start; see logs/server.log" >&2; exit 1; fi
echo "Floss server on http://localhost:$port (pid $new; stop with: kill $new)"
