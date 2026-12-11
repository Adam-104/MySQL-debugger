#!/bin/bash
# Container start: MySQL (on 127.0.0.1 only) and the API in one container.
# If either process stops, the container stops, so the host restarts it.
set -uo pipefail

DATA=/data/mysql
SOCK=/tmp/mysql.sock
PORT_DB=3306

rand() { head -c 64 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 28; }
ROOT_PW=$(rand)
APP_PW=$(rand)

# MySQL runs this file before it accepts connections: new random passwords on every start.
INIT=/tmp/init.sql
( umask 077
  cat > "$INIT" <<SQL
ALTER USER 'root'@'localhost' IDENTIFIED BY '${ROOT_PW}';
ALTER USER 'debugger'@'%' IDENTIFIED BY '${APP_PW}';
SQL
)

# Small memory footprint for a 512 MB host: no performance schema, tiny buffers, no binary log.
mysqld --no-defaults --datadir="$DATA" \
  --bind-address=127.0.0.1 --port="$PORT_DB" --socket="$SOCK" --pid-file=/tmp/mysql.pid --mysqlx=OFF \
  --init-file="$INIT" --secure-file-priv=NULL --performance-schema=OFF --skip-log-bin \
  --innodb-buffer-pool-size=48M --innodb-log-buffer-size=8M --innodb-adaptive-hash-index=OFF \
  --innodb-flush-log-at-trx-commit=2 --key-buffer-size=8M \
  --max-connections=40 --table-open-cache=100 --table-definition-cache=200 --thread-cache-size=4 \
  --tmp-table-size=16M --max-heap-table-size=16M --sort-buffer-size=512K --join-buffer-size=256K \
  --read-buffer-size=128K --read-rnd-buffer-size=256K &
MYSQL_PID=$!

ready=0
for _ in $(seq 1 120); do
  if MYSQL_PWD="$ROOT_PW" mysqladmin --no-defaults --socket="$SOCK" -uroot ping >/dev/null 2>&1; then ready=1; break; fi
  if ! kill -0 "$MYSQL_PID" 2>/dev/null; then echo "mysqld stopped while starting" >&2; exit 1; fi
  sleep 1
done
if [ "$ready" != 1 ]; then echo "mysqld did not become ready in time" >&2; kill "$MYSQL_PID" 2>/dev/null; exit 1; fi
rm -f "$INIT"

export DB_URL="jdbc:mysql://127.0.0.1:${PORT_DB}/mysql_debugger?allowPublicKeyRetrieval=true&useSSL=false"
export DB_USERNAME=debugger
export DB_PASSWORD="$APP_PW"
unset ROOT_PW APP_PW

# shellcheck disable=SC2086  # JAVA_OPTS is meant to split into words
java $JAVA_OPTS -jar /app/app.jar &
JAVA_PID=$!

trap 'kill -TERM "$JAVA_PID" "$MYSQL_PID" 2>/dev/null' TERM INT

wait -n "$JAVA_PID" "$MYSQL_PID"
code=$?
kill -TERM "$JAVA_PID" "$MYSQL_PID" 2>/dev/null
wait
# a clean stop after SIGTERM is a normal exit; anything else is reported so the host restarts the service
[ "$code" -gt 128 ] && code=0
exit "$code"
