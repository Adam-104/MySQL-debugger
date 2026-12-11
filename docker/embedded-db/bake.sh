#!/bin/bash
# Build-time step: create the MySQL data directory and load the demo data into the image,
# so a cold start only has to start mysqld (seconds) instead of initialising and seeding (minutes on a free CPU).
set -euo pipefail

DATA=/data/mysql
SOCK=/tmp/bake.sock

# --secure-file-priv=NULL: the default folder (/var/lib/mysql-files) does not exist in this image, and the app never imports/exports files
mysqld --no-defaults --initialize-insecure --datadir="$DATA" --secure-file-priv=NULL --log-error=/tmp/bake-init.log \
  || { cat /tmp/bake-init.log; exit 1; }

mysqld --no-defaults --datadir="$DATA" --skip-networking --mysqlx=OFF --secure-file-priv=NULL \
       --socket="$SOCK" --pid-file=/tmp/bake.pid --log-error=/tmp/bake-run.log &

ready=0
for _ in $(seq 1 120); do
  if mysqladmin --no-defaults --socket="$SOCK" -uroot ping >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
if [ "$ready" != 1 ]; then cat /tmp/bake-run.log; echo "mysqld did not start while baking the image" >&2; exit 1; fi

mysql --no-defaults --socket="$SOCK" -uroot < /seed/01-sample-data.sql
mysql --no-defaults --socket="$SOCK" -uroot < /seed/grants.sql

# fail the build now if the demo data is missing
rows=$(mysql --no-defaults --socket="$SOCK" -uroot -N -e "SELECT COUNT(*) FROM mysql_debugger.orders")
echo "baked demo data: orders=$rows"
[ "$rows" -gt 0 ]

mysqladmin --no-defaults --socket="$SOCK" -uroot shutdown
wait
rm -f /tmp/bake-*.log /tmp/bake.sock* /tmp/bake.pid
