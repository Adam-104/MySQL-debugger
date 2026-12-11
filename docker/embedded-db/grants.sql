-- Run once while the image is built, after db/01-sample-data.sql.
-- The password below is only a placeholder: start.sh replaces it with a random one every time the container starts,
-- and MySQL listens on 127.0.0.1 only, so nothing outside the container can reach it.
CREATE USER 'debugger'@'%' IDENTIFIED BY 'replaced-at-start';

-- The app never runs the statements it analyses, only EXPLAIN. EXPLAIN needs the privileges of the explained statement.
GRANT SELECT, INSERT, UPDATE, DELETE, SHOW VIEW ON mysql_debugger.* TO 'debugger'@'%';

-- "Use your own tables" mode creates a temporary schema named sbx_<random> per request and drops it afterwards.
GRANT ALL PRIVILEGES ON `sbx\_%`.* TO 'debugger'@'%';
FLUSH PRIVILEGES;
