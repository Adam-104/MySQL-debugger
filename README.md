# MySQL Query Debugger — see how MySQL will run your query, why it is slow, and how to fix it, without ever executing it

| Part | Technology |
|---|---|
| Backend | Java 25, Spring Boot 4.1.1 (Web MVC, Spring Data JDBC), Maven, MySQL Connector/J, HikariCP, Jackson |
| Frontend | React 18, Vite 5, plain CSS with theme variables, CodeMirror 6, `sql-formatter`, IBM Plex Sans and JetBrains Mono (bundled) |
| Database | MySQL 8 (8.4 in Docker Compose; **MySQL 8.0 inside the Render container** in production) |
| Tests | JUnit 5 (58 tests), Vitest + Testing Library + jsdom (57 tests) |
| Ops | Docker (multi-stage), Vercel (UI) + Render (API and MySQL in one container), GitHub Actions CI |

## Live demo

**<https://my-sql-debugger.vercel.app>**

The UI runs on Vercel and the API on Render (`https://mysql-debugger.onrender.com`), both on free plans. After a quiet period the API sleeps, so the first visit can take up to a minute. The page shows a "Waking up the server" notice while it waits and retries by itself.

## Screenshots

| | |
|---|---|
| ![Home](docs/screenshots/01-home.png)<br>**Home.** The purpose in one sentence, a one-click example and the editor. | ![Verdict](docs/screenshots/02-verdict-fixes.png)<br>**Verdict and fixes.** The headline, the biggest problem and the top fix come first. |
| ![Visual plan](docs/screenshots/03-visual-plan.png)<br>**Visual plan.** How MySQL reads each table, and the row funnel. | <img src="docs/screenshots/04-mobile-dark.png" alt="Phone, dark mode" width="240"><br>**Phone, dark mode.** Tables turn into stacked cards. |

## Contents

0. [Live demo and screenshots](#live-demo)
1. [Features](#1-features)
2. [How it fits together](#2-how-it-fits-together)
3. [Run it on your computer](#3-run-it-on-your-computer)
4. [Configuration reference](#4-configuration-reference)
5. [Backend, piece by piece](#5-backend-piece-by-piece)
6. [REST API reference](#6-rest-api-reference)
7. [Database](#7-database)
8. [Frontend, piece by piece](#8-frontend-piece-by-piece)
9. [Main flows, step by step](#9-main-flows-step-by-step)
10. [Security design](#10-security-design)
11. [Testing and CI](#11-testing-and-ci)
12. [Deploying](#12-deploying)
13. [Troubleshooting](#13-troubleshooting)
14. [Ideas for later](#14-ideas-for-later)
15. [Author](#15-author)
16. [License](#16-license)
17. [Changelog](#17-changelog)
18. [Performance](#18-performance)

---

## 1. Features

Slow SQL is hard to understand because MySQL's `EXPLAIN` is a dense table of codes (`type=ALL`, `Using filesort`, `rows=19876`). This tool turns it into something a person can learn from. The one rule behind the design: **your query is analysed, never executed.** Only `EXPLAIN` is sent to MySQL for it.

### For visitors

| Feature | What it does |
|---|---|
| **Purpose at a glance** | The first screen has a one-sentence promise, three benefits and a **See it on a slow query** button that runs a real example. After the first analysis it gives way to the editor. |
| **Verdict first** | One card with the headline ("1 warning, 1 index suggested"), the biggest problem, the top fix (with a Copy button) and a one-line summary of key facts. Detail sits in tabs: *Visual plan · Steps · Fixes · EXPLAIN · Notes*. |
| **SQL editor** | CodeMirror 6 with syntax colours, line numbers, bracket matching, **Format SQL** and autocomplete for keywords and for table and column names. `Ctrl/⌘ + Enter` analyses. |
| **Visual plan** | A diagram of how each table is read, colour-coded by access type, plus a "row funnel" (rows read versus kept). A "Show as table" alternative is included. All numbers are MySQL's *estimates*. |
| **Step-by-step walk-through** | A stepper with play/pause. The part of your SQL that belongs to the current step stays highlighted. |
| **Findings with a reason** | Every finding says *what* MySQL does, *why it matters* and *how to fix it*, with severity `WARNING`, `NOTICE` or `INFO`. |
| **Index suggestions** | Ready-to-run `CREATE INDEX` statements and a **What if I add this index?** button that compares the plan before and after on a temporary copy. |
| **Use your own tables** | Paste `CREATE TABLE` (and optional `INSERT`) statements and analyse a query against them. Nothing touches the demo data. |
| **Example links** | A line of one-click examples under the editor, each run against the demo tables. |
| **Tables panel** | Every table of the connected database with its exact row count. Click one to fill the editor. |
| **History and share links** | The last 10 queries are kept in your browser. **Share** puts the query in the URL fragment (`#q=…`), which is never sent to a server. |
| **Plain-English help** | Technical words (filesort, cost, key_len, filtered %) have dotted underlines and explain themselves on hover, focus or tap. A short "how to read the result" strip appears once. |
| **Copy as Markdown** | One button turns the verdict, top fix, EXPLAIN table and findings into Markdown for a pull request or ticket. |
| **Light, dark, system theme** | Remembered in your browser. |
| **Responsive** | Phone to desktop. Tables become stacked cards on narrow screens. |
| **Server status** | A "Waking up the server" notice appears if free hosting is slow. Placeholders hold the layout while data loads. |

### What it understands

| Statement | What you get |
|---|---|
| `SELECT` (joins, subqueries, `UNION`) | Logical flow `FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT`, `EXPLAIN` and `EXPLAIN FORMAT=JSON`, performance findings |
| `WITH` / `WITH RECURSIVE` | Each CTE explained: merged or materialized, and why; recursion rules |
| Window functions | A `WINDOW` step (partition → sort → frame), extra-sort detection, `LAST_VALUE` and ranking pitfalls |
| `INSERT`, `REPLACE`, `UPDATE`, `DELETE` | Row lifecycle (locate → triggers → constraints → write → commit), missing `WHERE`, unsafe `LIMIT`, scans that lock rows, batch size, triggers on the table |
| `CREATE VIEW` | `MERGE` vs `TEMPTABLE` (and what blocks merging), `CHECK OPTION`, `EXPLAIN` of the view body |
| `CREATE TRIGGER` | When it fires relative to constraints and writes, per-row cost, invalid `NEW`/`OLD`, writes to its own table, `BEFORE` vs `AFTER` advice |
| `CREATE INDEX`, `ALTER TABLE … ADD INDEX` | Build process, usable column prefixes, duplicate or redundant indexes (checked against the real schema), `TEXT` prefix, low selectivity |

Typical findings: full table scan (a warning above 1,000 estimated rows, otherwise a notice), index available but not used, filesort, temporary table, join buffer, `SELECT *`, leading wildcard in `LIKE`, `ORDER BY RAND()`, deep pagination, subquery in the select list, recursive CTE cost, ranking function without `ORDER BY`, `UPDATE`/`DELETE` without `WHERE`, trigger pitfalls and duplicate indexes.

### For the person running it

* Free to host: Vercel + Render, with **no separate database service**. MySQL runs inside the same container as the API.
* The demo data is rebuilt into the image on every deploy, so nothing can be lost or go stale.
* `GET /api/health` reports whether the API and the database are up.
* No accounts, no secrets in the repository. Passwords are generated fresh on every start.

---

## 2. How it fits together

### The analysis pipeline

```mermaid
flowchart TD
    U[Visitor pastes SQL, optionally a schema] --> FE[React UI]
    FE -->|POST /api/analyze| C[DebugController]
    C --> A[AnalysisService]
    A --> V[QueryValidator<br/>length, one statement, no dangerous functions]
    V --> K[StatementClassifier<br/>SELECT, DML, VIEW, TRIGGER, INDEX]
    K --> X{Explainer per type}
    X -->|SELECT / WITH| S1[SelectExplainer + ExecutionFlowService]
    X -->|INSERT / UPDATE / DELETE| S2[DmlExplainer]
    X -->|CREATE VIEW| S3[ViewExplainer]
    X -->|CREATE TRIGGER| S4[TriggerExplainer]
    X -->|CREATE INDEX| S5[IndexExplainer]
    S1 & S2 & S3 --> E[DebugService: EXPLAIN and EXPLAIN FORMAT=JSON]
    E --> P[PerformanceAnalyzer]
    E --> I[IndexSuggester]
    P & I & S4 & S5 --> R[DebugResponse JSON]
    R --> FE
    FE --> OUT[Verdict, Visual plan, Steps, Fixes, EXPLAIN, Notes]
```

### Production layout

```mermaid
flowchart LR
    B([Browser]) -->|1. page and scripts| V[Vercel CDN<br/>static React build]
    B -->|2. GET /api/health, then /api/analyze| API
    subgraph R[Render: one Docker container]
        API[Spring Boot API] -->|JDBC, 127.0.0.1:3306| DB[(MySQL 8.0<br/>demo data baked in)]
    end
```

The page comes from Vercel. The browser then calls the Render API directly (cross-origin, allowed by `APP_CORS_ORIGINS`). The first thing the page does is ping `/api/health`, which wakes a sleeping free-tier API while the visitor reads.

Inside the Render container, `start.sh` runs two processes: `mysqld` (bound to `127.0.0.1` only, so it is not reachable from outside) and the Java API. If either one stops, the container exits and Render restarts it.

### Repo layout

```
mysql-debugger/
├── README.md                    ← this file
├── DEPLOY.md                    ← shorter deployment checklist
├── LICENSE                      ← MIT
├── Dockerfile                   ← React + API in one image (for docker compose or a single service)
├── Dockerfile.api               ← backend-only image (API against an external MySQL)
├── Dockerfile.embedded          ← API + MySQL 8.0 in one image: what Render runs
├── docker-compose.yml           ← MySQL 8.4 with demo data + the app, for local use
├── .gitattributes               ← keeps *.sh, *.sql and Dockerfiles on LF line endings
├── .github/workflows/ci.yml     ← backend tests, frontend tests + build, Docker build
│
├── db/
│   ├── 01-sample-data.sql       ← demo schema: customers (1,000), orders (20,000), order_audit
│   └── 02-app-user.sql          ← least-privilege MySQL user "debugger" + sandbox grant (local use)
│
├── docker/embedded-db/
│   ├── bake.sh                  ← build time: create the data folder and load the demo data
│   ├── start.sh                 ← run time: random passwords, start MySQL, then the API
│   └── grants.sql               ← the "debugger" user and its privileges
│
├── backend/                     ← Spring Boot application
│   └── src/main/java/com/mysqldebugger/
│       ├── config/              ← JacksonConfig, CorsConfig
│       ├── controller/          ← DebugController (all /api endpoints)
│       ├── exception/           ← ApiExceptionHandler, InvalidQueryException
│       ├── model/               ← request and response data classes
│       └── service/             ← all the logic
│
└── frontend/                    ← React application
    ├── vercel.json              ← build settings, long caching for /assets, security headers
    ├── .env.example             ← VITE_API_BASE_URL and the optional link variables
    └── src/
        ├── App.jsx, api.js, main.jsx, styles.css, config.js
        ├── samples.js           ← example queries (match db/01-sample-data.sql)
        ├── planModel.js         ← EXPLAIN → visual plan, before/after comparison
        ├── sqlHighlight.js      ← which part of the SQL a step refers to
        ├── components/          ← UI pieces (section 8)
        └── lib/                 ← small pure helpers (section 8)
```

---

## 3. Run it on your computer

### Option A: Docker (one command)

```bash
docker compose up --build
# open http://localhost:8080
```

This starts MySQL 8.4 with the demo data and the app.

### Option B: development setup (Windows + IntelliJ friendly)

Prerequisites: JDK 25, Node 22, a MySQL 8 server.

```bash
# 1. database with demo data (run from the repo root)
mysql -u root -p < db/01-sample-data.sql

# 2. backend → http://localhost:8080
cd backend
export DB_URL='jdbc:mysql://localhost:3306/mysql_debugger?allowPublicKeyRetrieval=true&useSSL=false'
export DB_USERNAME=root DB_PASSWORD=root
./mvnw spring-boot:run          # Windows: mvnw.cmd spring-boot:run, or run MysqlDebuggerApplication in IntelliJ

# 3. frontend → http://localhost:5173 (proxies /api to :8080)
cd frontend
npm install
npm run dev
```

Notes:

* In IntelliJ, set `DB_URL`, `DB_USERNAME` and `DB_PASSWORD` as environment variables in the run configuration, or edit the defaults in `application.properties`.
* The command is `npm run dev` (not `run npm dev`).
* From the `backend` folder the SQL files are one level up: `..\db\01-sample-data.sql`.
* To use "What if I add this index?" and "Use your own tables" locally, the MySQL user needs `` GRANT ALL ON `sbx\_%`.* `` (already in `db/02-app-user.sql`). With `root` it works without extra steps.
* Production builds serve the React files from Spring Boot itself, so there is no separate frontend server.

---

## 4. Configuration reference

### Backend (environment variables)

| Variable | Meaning | Default |
|---|---|---|
| `DB_URL` | JDBC URL, e.g. `jdbc:mysql://HOST:PORT/mysql_debugger` | `jdbc:mysql://localhost:3306/mysql_debugger` |
| `DB_USERNAME` | MySQL user | `root` |
| `DB_PASSWORD` | MySQL password | `root` (local only) |
| `PORT` / `SERVER_PORT` | HTTP port (Render sets `PORT`) | `8080` |
| `APP_CORS_ORIGINS` | Frontend origins allowed to call `/api` when the UI is hosted elsewhere. Comma separated, `*` wildcard allowed (e.g. `https://my-app.vercel.app`). Not needed for the single-container image. | empty |
| `APP_SANDBOX_SCHEMAS` | Optional fixed names for temporary schemas, for hosts that cannot grant a wildcard. Leave unset to use random `sbx_<uuid>` names. | unset |
| `JAVA_OPTS` | JVM options. `Dockerfile.embedded` sets small-memory values for Render's free 512 MB. | `-XX:MaxRAMPercentage=75` |

**In the Render container (`Dockerfile.embedded`)** you do **not** set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` or `APP_SANDBOX_SCHEMAS`. `start.sh` creates the passwords and exports the first three itself. Only `APP_CORS_ORIGINS` is needed.

### Frontend (build-time variables)

| Variable | Meaning | Default |
|---|---|---|
| `VITE_API_BASE_URL` | Backend address for the split deployment, e.g. `https://mysql-debugger.onrender.com` (no trailing slash). Leave unset for local dev and the single container. | empty |
| `VITE_REPO_URL`, `VITE_AUTHOR_URL` | Optional. Links shown in the About section. Nothing is shown when empty. | empty |

`VITE_*` values are read **at build time**. After changing one, redeploy the Vercel project.

`application.properties` also sets `spring.datasource.hikari.connection-timeout=30000`, because a first connection on a small, slow server can take longer than five seconds.

**Never commit real passwords.** Put them in the hosting platform's environment settings.

---

## 5. Backend, piece by piece

**Layers.** The controller (`DebugController`) is thin: it reads JSON, calls a service and returns JSON. Services hold all the logic and keep no per-visitor state, except the sandbox slot pool. Models are plain records that become the JSON. One exception handler turns failures into a consistent error JSON.

### Services

| Class | Responsibility |
|---|---|
| `AnalysisService` | **The orchestrator.** validate → classify → explain by type → `EXPLAIN` → findings → index suggestions. With a schema it runs everything inside a sandbox and adds a note about empty or sampled data. Adds a note when the target table has triggers. |
| `QueryValidator` | Safety checks before anything touches the database: max 20,000 characters, no executable comments (`/*! … */`), exactly one statement (a trigger body may contain `;`), no `SLEEP`, `BENCHMARK`, `LOAD_FILE`, `OUTFILE`, `DUMPFILE`. Strips comments and `DELIMITER` lines. |
| `StatementClassifier` | Looks at the first keyword(s) and returns a `StatementType`. Understands `WITH … SELECT/INSERT/UPDATE/DELETE`, views, triggers and indexes. |
| `SelectExplainer` | Flow and summary for `SELECT` / `WITH … SELECT`, plus SQL-level advice (`ORDER BY RAND()`, deep pagination, subqueries). |
| `ExecutionFlowService` | Builds the ordered steps of a SELECT, including CTEs, window functions and `UNION`. Locates clauses on a "masked" copy of the query, so keywords inside strings, functions or subqueries are never mistaken for clauses. |
| `CteParser`, `WindowFunctionParser`, `SqlFeatures` | Small parsers: split `WITH` clauses, find `func() OVER (…)`, detect what blocks view or CTE merging. |
| `DmlExplainer` | Flow for `INSERT`, `REPLACE`, `UPDATE`, `DELETE` and DML-specific findings. |
| `ViewExplainer` | `CREATE VIEW`: stored vs run-time behaviour, `MERGE` vs `TEMPTABLE`, `CHECK OPTION`, and the view's `SELECT` body. |
| `TriggerExplainer` | `CREATE TRIGGER`, from its definition only. It is never run. |
| `IndexExplainer` | `CREATE INDEX` / `ALTER TABLE … ADD INDEX`: parses the definition, then checks it against the table's real indexes and columns. |
| `DebugService` | The **only** class that runs SQL for analysis: `EXPLAIN`, `EXPLAIN FORMAT=JSON` and `INFORMATION_SCHEMA` lookups (all with bind parameters). |
| `JsonExecutionPlanService` | Parses MySQL's JSON plan (cost, filesort and temporary-table flags, nested blocks). |
| `PerformanceAnalyzer` | Turns plan + flow + query text into `PerformanceIssue`s. |
| `IndexSuggester` | For scanned tables proposes `CREATE INDEX` with the usual rule: **equality columns first, then sort columns (or one range column)**. Skips ideas an existing index already covers. |
| `SchemaScript` | Validates and splits pasted schema text. Accepts only `CREATE TABLE`, `CREATE INDEX`, `ALTER TABLE`, `INSERT INTO`. Rejects `SELECT`, `db.table` names, file options and dangerous functions. Limits: 100,000 characters, 200 statements. |
| `SchemaSandboxService` | Temporary schemas (below). |
| `WhatIfService` | Analyses the query, applies **one** validated index to the temporary copy, analyses again, returns both. |
| `SchemaStatsService` | Lists the connected database's tables with exact row counts (up to 50) and column names (for autocomplete). |
| `SqlText`, `SqlScan` | Shared text helpers: masking, quote skipping, bracket matching, splitting on top-level commas. |

### Temporary schemas ("sandbox")

Two features need a place to try things without touching real data: **your own tables** and **What if I add this index?**

* The app creates a schema, runs the pasted `CREATE TABLE` / `INSERT` statements (or copies the demo tables, max 20 tables and about 500,000 rows), runs `ANALYZE TABLE` so statistics match, performs the analysis and **drops the schema** in a `finally` block.
* Everything runs on **one pooled connection** inside a transaction, so the normal `JdbcTemplate` calls elsewhere see the sandbox as the default schema.
* At most **4** sandboxes run at once. A fifth request gets "The server is busy… try again".
* **Names:** by default `sbx_<uuid>` per request. This needs a database user with privileges on the pattern `` `sbx\_%` ``, which the embedded MySQL user has. On a managed host that cannot grant wildcards (for example MySQL with `partial_revokes=ON`), set `APP_SANDBOX_SCHEMAS=sbxslot1,…` and grant those exact names instead.

### Models

| Class | Purpose |
|---|---|
| `DebugRequest` | `{ query, schema? }` |
| `WhatIfRequest` | `{ query, schema?, indexDdl }` |
| `DebugResponse` | `query`, `statementType`, `summary`, `executionFlow[]`, `executionPlan[]`, `jsonExecutionPlan`, `performanceIssues[]`, `indexSuggestions[]`, `notes[]` |
| `WhatIfResponse` | `{ indexDdl, before, after, copyOfDatabase }` (both are full `DebugResponse`s) |
| `ExecutionStep` | `step`, `operation`, `description`, `expression`, `details` |
| `ExplainResult` | One row of tabular `EXPLAIN` |
| `JsonExecutionPlan` | `queryCost`, `orderingUsingFilesort`, `groupingUsingTemporaryTable`, nested blocks |
| `PerformanceIssue` | `severity`, `title`, `description`, `reason`, `suggestion`, `table`, `estimatedRows` |
| `IndexSuggestion` | `table`, `columns`, `ddl`, `reason` |
| `TableStats` | `{ name, rows, columns }` |
| `StatementType` | `SELECT, CTE_SELECT, INSERT, REPLACE, UPDATE, DELETE, CREATE_VIEW, CREATE_TRIGGER, CREATE_INDEX, UNSUPPORTED` |

---

## 6. REST API reference

Base path `/api`. All bodies are JSON.

| Method and path | Purpose | Body → Response |
|---|---|---|
| `POST /api/analyze` (alias `/api/debug`) | Analyse one statement | `{query, schema?}` → `DebugResponse` |
| `POST /api/whatif` | Before/after for one index | `{query, schema?, indexDdl}` → `WhatIfResponse` |
| `POST /api/schema/check` | Load a pasted schema into a temporary database and list its tables | `{schema}` → `[{name, rows, columns}]` |
| `GET /api/health` | Liveness check that also pings the database; wakes a sleeping host | → `{status, db}` |
| `GET /api/tables` | Tables of the connected database with row counts | → `[{name, rows, columns}]` |
| `GET /api/columns` | Column names per table (autocomplete) | → `{ "customers": ["id","name",…] }` |

**Example**

```http
POST /api/analyze
Content-Type: application/json

{"query": "UPDATE orders SET status = 'ARCHIVED'"}
```

```json
{
  "statementType": "UPDATE",
  "summary": "UPDATE changes every row of 'orders'.",
  "executionFlow": [{ "step": 1, "operation": "TARGET", "description": "…", "expression": "orders", "details": "" }],
  "executionPlan": [{ "table": "orders", "type": "ALL", "rows": 19876 }],
  "jsonExecutionPlan": { "queryCost": 2012.5, "orderingUsingFilesort": false },
  "performanceIssues": [{
    "severity": "WARNING",
    "title": "UPDATE Without WHERE",
    "reason": "It touches and locks all rows, produces a huge undo log …",
    "suggestion": "Add a WHERE clause, or update in batches …"
  }],
  "indexSuggestions": [],
  "notes": ["…"]
}
```

**Errors** are always `{"error": "<CODE>", "message": "<text>"}`:

| HTTP | `error` | When |
|---|---|---|
| 400 | `INVALID_QUERY` | Empty, too long, stacked, dangerous or unsupported input; bad pasted schema; busy server |
| 400 | `INVALID_REQUEST` | Body is not valid JSON |
| 400 | `DATABASE_ERROR` | MySQL rejected something (syntax error, unknown table or column, no permission, connection problem) |
| 500 | `PLAN_PARSE_ERROR` | The JSON plan from MySQL could not be understood |

---

## 7. Database

### Demo schema (`db/01-sample-data.sql`)

| Table | Rows | Notes |
|---|---|---|
| `customers` | 1,000 | `id`, `name`, `email`, `city` |
| `orders` | 20,000 | `customer_id` is indexed; `status` and `created_at` deliberately are **not**, so full scans and filesorts are easy to see |
| `order_audit` | 0 | target of the audit-trigger example |

The script creates the `mysql_debugger` database, fills the tables with generated rows and runs `ANALYZE TABLE`.

### The app's MySQL user

`debugger` has `SELECT, INSERT, UPDATE, DELETE, SHOW VIEW` on `mysql_debugger.*` (MySQL needs the privileges of the statement being explained) and `ALL` on `` `sbx\_%`.* `` for the sandbox. It never uses `root`. Locally this comes from `db/02-app-user.sql`; in the Render container from `docker/embedded-db/grants.sql`.

### MySQL inside the Render container

Production does not use a separate database service. `Dockerfile.embedded` builds an image that contains the API **and** MySQL 8.0:

| Step | When | What happens |
|---|---|---|
| Install | image build | `mysql-server-core-8.0` from Ubuntu 24.04 ("noble"). The base image is pinned to `eclipse-temurin:25-jre-noble` because newer Ubuntu releases only ship MariaDB, whose `EXPLAIN` output differs. |
| Bake | image build (`bake.sh`) | Creates the data folder, loads `db/01-sample-data.sql` and `grants.sql`, checks that `orders` has rows, then shuts MySQL down. The demo data is now part of the image. |
| Start | every container start (`start.sh`) | Generates random passwords for `root` and `debugger`, starts `mysqld` on `127.0.0.1:3306`, waits until it answers, exports `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, and starts Java. |
| Stop | container exit | If either process dies, `start.sh` stops the other and exits, so Render restarts the whole container. |

Things to know:

* **The data is not saved between restarts.** That is intended: every start begins from the clean baked copy, and the sandbox schemas are temporary anyway. No visitor can change the demo data for the next one for long.
* **Nobody can connect from outside.** MySQL listens only on `127.0.0.1`, and the passwords exist only in the running process.
* **Memory is tuned for 512 MB:** performance schema off, small buffer pool (48 MB), JVM heap `-Xmx170m`. If Render logs "Out of memory", lower the buffer pool in `start.sh` or use a larger instance.
* **Why real MySQL and not another "MySQL-compatible" host.** The app parses MySQL's own `EXPLAIN` and `EXPLAIN FORMAT=JSON`. TiDB has no `FORMAT=JSON` and a different plan layout, and MariaDB's output differs. PostgreSQL-based hosts (Supabase, Neon) would need a rewrite.

### Moving to another database

Any MySQL 8 server works. Load `db/01-sample-data.sql`, create the limited user (`db/02-app-user.sql` with your own password), set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` on the host, and use `Dockerfile.api` instead of `Dockerfile.embedded`.

---

## 8. Frontend, piece by piece

### Data flow in `App.jsx`

* **State:** the SQL text, the optional schema, the last result, the active tab, loading and error, the history list, and the connected database's tables and columns.
* **Run:** `run(sql, schema)` → `api.analyze` → store the result, switch to the *Fixes* tab, add to history and write a share link into the address bar.
* **On load:** the page pings `/api/health` to wake the API and fetches the results view's code while the browser is idle. If the URL has `#q=…`, the query is filled in and analysed at once. Tables and columns are fetched once.
* **Layout:** header → (purpose hero until the first analysis) → editor → (example links when nothing has run) → verdict + tabs → tables panel → About.

### Components (`src/components/`)

| Component | What it does |
|---|---|
| `Header` | Logo, title, a short tagline (hidden while the hero is shown) and the theme toggle. |
| `Hero` | The purpose in a headline, a paragraph, three benefits and a button that runs a slow example. Shown only before the first analysis. |
| `HowToRead` | A dismissible three-line guide above the first result. The dismissal is remembered in `localStorage`. |
| `Term` | Wraps a technical word and shows its explanation (from `lib/glossary.js`) on hover, focus or tap. |
| `Icon` | The inline-SVG line-icon set used instead of emoji. |
| `About` | Footer: what the app does, whether it is safe, why the first load can be slow, optional links. |
| `ServerStatus` | "Waking up the server" notice while a request is slow. |
| `Skeleton` | Placeholder blocks while results and tables load. |
| `Results` | Verdict and tabs, loaded on demand after the first analysis. |
| `ThemeToggle` | System / Light / Dark. Writes `data-theme` on `<html>`. |
| `Editor` | The input card: example dropdown, SQL editor, **Format SQL**, Analyze, the collapsible **Use your own tables** box and the "Schema mode is on" banner. |
| `SqlEditor` | The CodeMirror 6 editor: colours from CSS variables (so it follows the theme), autocomplete, `Ctrl/⌘+Enter`, and syncing when text changes from outside. |
| `ExampleCards` | The line of example links under the editor. |
| `HistoryMenu` | Popover with the last queries: open, remove one, or clear all. |
| `ShareButton` | Copies a link that re-opens the query. |
| `Verdict` | The answer first: tone icon, headline, biggest problem, top fix with Copy, one-line facts, **Copy as Markdown**. |
| `Tabs` | Accessible tabs (arrow keys, Home/End). Only the active panel is rendered. |
| `VisualPlan` | The plan diagram and the row funnel, with a "Show as table" alternative. |
| `FlowStepper` | The step list with play/pause and the pinned "Your query" panel that highlights the current step's SQL. |
| `Issues` | The findings list: severity, what, why it matters, how to fix. |
| `IndexSuggestions` | Suggested `CREATE INDEX` statements with Copy and **What if I add this index?** (before/after table and cost bars). |
| `ExplainTable` | The raw MySQL `EXPLAIN` rows with access-type badges. |
| `Notes` | "Good to know" notes. |
| `TablesPanel` | Collapsible list of the database's tables with row counts. Click to insert a `SELECT`. |
| `Overview` | An earlier summary card, superseded by `Verdict`. Not used and safe to delete. |

### Helper modules

| File | Purpose |
|---|---|
| `api.js` | `analyze`, `fetchTables`, `fetchColumns`, `checkSchema`, `whatIf`. Turns network and server failures into a readable `Error(message)`; 70-second timeout, retries on network errors and 502/503/504. |
| `planModel.js` | `accessInfo`, `buildPlan` (groups, post-steps, row funnel), `summarize`, `compareWhatIf`. |
| `sqlHighlight.js` | `locateStep` finds which part of the query a step refers to; `splitAround` cuts the text for rendering. |
| `samples.js` | The example queries. |
| `lib/verdict.js` | `buildVerdict(result)` → tone, headline, counts, biggest problem, top fix. |
| `lib/markdown.js` | `buildMarkdown(result, sql)` → the analysis as Markdown. |
| `lib/glossary.js` | One-line explanations of EXPLAIN terms. |
| `lib/history.js` | Last 10 queries in `localStorage` (key `mysql-debugger:history:v1`); every storage call is guarded. |
| `lib/share.js` | Encodes `{sql, schema}` as base64url in `#q=…`, decodes safely, marks links over 8,000 characters as too long. |
| `lib/theme.js` | Stored theme and applying it to `<html>`. |
| `lib/format.js` | Loads `sql-formatter` on demand; skips `DELIMITER` scripts. |
| `lib/schemaColumns.js` | Pulls table and column names out of pasted `CREATE TABLE` text for autocomplete. |
| `config.js` | Optional `VITE_REPO_URL` and `VITE_AUTHOR_URL`. |

### Design notes

* **Look:** warm off-white and ink with one orange accent, flat surfaces with hairline borders, small corner radius, line icons instead of emoji. Text is IBM Plex Sans; SQL, table names and numbers use JetBrains Mono. Both fonts are bundled (no external font request). Colour marks only what matters (the problem, the fix).
* **Theme:** colours are CSS variables. Dark values apply for the system theme through `prefers-color-scheme` and for the explicit choice through `data-theme`.
* **Accessibility:** tabs follow the WAI-ARIA pattern; severity and status always use an icon **and** a label, never colour alone; focus rings are visible; the plan has a table alternative. An automated `axe-core` scan of light and dark, on desktop and phone, reported no violations.
* **Privacy:** history stays in your browser. Share links keep the query in the URL fragment, which browsers do not send to servers.

---

## 9. Main flows, step by step

### Analyse a query

1. The visitor types SQL (or clicks an example) and presses **Analyze** or `Ctrl/⌘ + Enter`.
2. `App.jsx` calls `api.analyze`, which `POST`s to `/api/analyze`.
3. **Validate:** reject empty or over-long input, stacked statements, executable comments and dangerous functions.
4. **Classify** the statement (`SELECT`, `INSERT`, …, `CREATE_TRIGGER`, `CREATE_INDEX`).
5. **Explain by type:** a parser-based explainer builds the human-readable steps, the summary and SQL-level advice.
6. **Ask MySQL:** for statements MySQL can explain, run `EXPLAIN` and `EXPLAIN FORMAT=JSON`.
7. **Analyse:** `PerformanceAnalyzer` produces findings, `IndexSuggester` proposes indexes.
8. **Respond** with one JSON object. The UI shows the verdict, adds the query to history and writes a share link. Nothing is stored on the server.

### Use your own tables

1. The visitor pastes `CREATE TABLE` / `INSERT` statements and presses **Load & check tables** (or just analyses).
2. `SchemaScript` validates the text (allowed statements only, size limits).
3. `SchemaSandboxService` creates `sbx_<uuid>`, runs the statements and `ANALYZE TABLE`, and runs the whole analysis inside it.
4. The schema is dropped in a `finally` block and the connection's default schema is restored.

### What if I add this index?

1. The visitor clicks the button on an index suggestion.
2. `WhatIfService` copies the demo tables into a temporary schema, analyses the query (**before**), applies the one validated `CREATE INDEX`, analyses again (**after**), and drops the schema.
3. The UI compares access type, chosen index, estimated rows, cost, and whether the sort or temporary table disappeared. With tiny tables MySQL may keep the full scan, and the result then says "No change".

### Share a link

1. **Share** encodes the SQL (and schema) as base64url into `#q=…`.
2. Whoever opens the link has the query filled in and analysed. The fragment never reaches a server.

### First visit to a sleeping server

1. The page pings `/api/health` immediately.
2. If the answer is slow, `ServerStatus` shows "Waking up the server".
3. API calls retry on network errors and 502/503/504, so the first analysis usually succeeds without the visitor doing anything.

---

## 10. Security design

**Analysed, not executed**

* Only `EXPLAIN` is sent to MySQL, and only for `SELECT`/DML text and for the body of a view. `CREATE TRIGGER`, `CREATE VIEW` and `CREATE INDEX` are parsed locally and never run.
* Stacked statements, executable comments, `SLEEP()`, `BENCHMARK()`, `LOAD_FILE()`, `INTO OUTFILE` / `DUMPFILE` are rejected before reaching the database.
* `INFORMATION_SCHEMA` lookups use bind parameters. Names built into SQL come from `INFORMATION_SCHEMA` or are generated by the server, and are backtick-quoted.

**Sandbox**

* The only visitor-written statements that actually run are the pasted table definitions and, for "What if", one validated `CREATE INDEX`, and only inside a temporary schema.
* Pasted schemas accept only `CREATE TABLE`, `CREATE INDEX`, `ALTER TABLE`, `INSERT INTO`. `SELECT`, `db.table` names and file options are rejected. Size and count limits apply.
* Temporary schemas are dropped after each request.

**Database**

* The app uses the limited `debugger` user, never `root`.
* In production MySQL listens on `127.0.0.1` inside the container only. The passwords are random per start and are not stored anywhere.
* `mysqld` runs as an unprivileged user (`appuser`), not as root.

**Access control**

* There are **no accounts or logins**. This is a public tool over demo data. Anyone who can reach the site can analyse queries and see the demo tables' names, columns and row counts.
* The API accepts calls only from origins listed in `APP_CORS_ORIGINS`.
* If abuse becomes a concern, add rate limiting at a reverse proxy or in Spring.

**Secrets**

* No secrets are in the repository. Query history and theme live in the visitor's browser; share links keep the query in the URL fragment.

---

## 11. Testing and CI

```bash
cd backend  && mvn test                  # unit tests need no database; the context-load test needs MySQL
cd frontend && npm test && npm run build # Vitest + jsdom, then a production build
```

| Area | Tests | What they cover |
|---|---|---|
| Backend | 58 | validator, classifier, flow building (CTE, window, nesting), JSON-plan parsing, analyser rules, schema-script validation, schema stats, end-to-end analysis service, application context |
| Frontend | 57 | verdict, Markdown export, history, share links, theme, format, schema columns, the real CodeMirror editor, and App-level flows: first screen, tabs, history, share, theme, toolbar |

`.github/workflows/ci.yml` runs on every push to `main` and on pull requests:

1. **backend:** a MySQL 8.4 service container and `mvn -B verify` on JDK 25.
2. **frontend:** Node 22, `npm ci`, `npm test`, `npm run build`.
3. **docker:** builds the production image once the two jobs above pass.

---

## 12. Deploying

The live demo runs as two free services. There is no third service for the database.

```mermaid
flowchart LR
    G[(GitHub repo)] -->|auto deploy, root: frontend| V[Vercel<br/>React build on a CDN]
    G -->|auto deploy, Dockerfile.embedded| R[Render<br/>API + MySQL 8.0]
    B([Browser]) --> V
    B -->|VITE_API_BASE_URL| R
```

Every `git push` to `main` redeploys both. `DEPLOY.md` has a shorter checklist.

### 12.1 Push to GitHub

```bash
git add .
git commit -m "Your message"
git branch -M main
git remote add origin https://github.com/<your-username>/MySQL-debugger.git   # first time only
git push -u origin main
```

If `git push` says the remote contains work you do not have, run `git pull --no-rebase --no-edit`, resolve any conflict, then push again. Do not force-push.

### 12.2 Backend and database on Render

*New → Web Service → connect the GitHub repo → Language **Docker** → Instance type **Free**.*

| Setting | Value |
|---|---|
| Dockerfile Path | `./Dockerfile.embedded` |
| Docker Build Context Directory | `.` |

Environment variables:

| Key | Value |
|---|---|
| `APP_CORS_ORIGINS` | the Vercel address, e.g. `https://my-sql-debugger.vercel.app` (no trailing slash; `*` wildcards allowed, e.g. `https://my-sql-debugger-*.vercel.app` for previews) |

Do **not** set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` or `APP_SANDBOX_SCHEMAS`. If they exist from an older setup, delete them.

Render sets `PORT` itself. When the deploy shows **Live**, open `https://<your-service>.onrender.com/api/health`. It should answer `{"status":"ok","db":true}`. The build takes a few minutes because it installs MySQL and loads the demo data.

### 12.3 Frontend on Vercel

1. vercel.com → *Add New → Project* → import the GitHub repository.
2. **Root Directory:** `frontend`. Vercel detects Vite; `frontend/vercel.json` sets the build command, output folder, one-year caching for hashed files in `/assets` and security headers.
3. **Environment Variables:** `VITE_API_BASE_URL` = `https://<your-service>.onrender.com` (no trailing slash). If Vercel warns that a variable with a public prefix is exposed to the browser, set its type to **Config** and keep the name: the value is only the public API address, and the `VITE_` prefix is what makes Vite include it.
4. *Deploy*, then put the Vercel address into `APP_CORS_ORIGINS` on Render.

### 12.4 After it is live

* Open the Vercel address and press **Ctrl+F5**. The *Database tables* panel should list `customers`, `orders` and `order_audit`, and an example should return results.
* The first request after a quiet period can take up to a minute. The page shows "Waking up the server" meanwhile.

### 12.5 Free-tier behaviour

* A free Render service sleeps after about 15 minutes without traffic. Waking it now also starts MySQL, so allow up to a minute or two.
* **Optional:** a free uptime monitor (for example UptimeRobot) requesting `/api/health` every 5 minutes keeps the API awake. Check Render's current free-tier terms before relying on this.
* The free instance has 512 MB of memory. The image is tuned for that (section 7).

### 12.6 Configuration summary

| Where | Variable | Purpose |
|---|---|---|
| Render | `APP_CORS_ORIGINS` | Frontend addresses allowed to call the API |
| Vercel | `VITE_API_BASE_URL` | Where the built frontend sends API calls |
| Vercel | `VITE_REPO_URL`, `VITE_AUTHOR_URL` (optional) | Links in the About section; set as **Config** like the API address |

### 12.7 Alternative layouts

* **One container with the UI:** the root `Dockerfile` bundles the React build into the Spring Boot jar. `docker compose up -d --build` runs it with MySQL 8.4. `VITE_API_BASE_URL` and `APP_CORS_ORIGINS` are not needed.
* **API only, external MySQL:** `Dockerfile.api` plus `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` (and `APP_SANDBOX_SCHEMAS` if the host cannot grant a wildcard).

---

## 13. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `'run' is not recognized` | The command is `npm run dev`. |
| `customers` table does not exist | Load the demo data: `mysql -u root -p < db/01-sample-data.sql` (from the repo root; from `backend` use `..\db\…`). In schema mode the demo tables are intentionally unavailable. |
| Render build: `Package 'mysql-server-core-8.0' has no installation candidate` | The base image moved to an Ubuntu release that only ships MariaDB. Keep `FROM eclipse-temurin:25-jre-noble` in `Dockerfile.embedded`. |
| Render build: `Failed to access directory for --secure-file-priv` | MySQL's default file folder does not exist in the image. `mysqld` must be started with `--secure-file-priv=NULL` (already in `bake.sh` and `start.sh`). |
| Render build or start: `bad interpreter` / `\r: command not found` on a `.sh` file | The script has Windows (CRLF) line endings. `.gitattributes` forces LF; run `git add --renormalize .` and commit. The Dockerfile also strips CRs. |
| Render log: *Out of memory* or the service restarts in a loop | The free 512 MB is too tight. Lower `innodb_buffer_pool_size` in `docker/embedded-db/start.sh`, or use a larger instance. |
| Render: *No open ports detected* / *Timed Out* | MySQL and the JVM are slow to start on the free CPU. Check the log for a real `Caused by:` error; if there is none, redeploy with **Manual Deploy → Deploy latest commit**. |
| `/api/health` answers `"db": false` | MySQL inside the container is not up yet (wait a minute) or crashed. Check the Render log for the `mysqld` lines. |
| `Failed to obtain JDBC Connection` (external database) | The remote server is slower than the timeout, or the credentials are wrong. `connection-timeout` is already 30 s. |
| `Access denied … to database 'sbx_…'` | The app user cannot create temporary schemas. Grant ``ALL PRIVILEGES ON `sbx\_%`.*``, or on hosts without wildcard grants use `APP_SANDBOX_SCHEMAS` with fixed names. The embedded MySQL already has the grant. |
| *The server is busy analysing other schemas* | All four sandbox slots are in use. Retry in a moment. |
| MySQL ignores a suggested index in "What if" | With tiny tables a full scan is cheaper. The result then says "No change". |
| Error persists after a fix | The browser may be showing a cached page. Press **Ctrl+F5**. |
| Site slow on first visit | Free hosting sleeps when idle. The page shows "Waking up the server" and retries by itself. |
| Vercel page shows *Could not load tables: Request failed (404)* | The build asked Vercel itself for `/api/...`, so `VITE_API_BASE_URL` was missing at build time. Add it (exact name, no trailing slash), **Redeploy**, press Ctrl+F5. |
| Vercel page shows *Cannot reach the backend* after a minute | Usually CORS or a typo. `APP_CORS_ORIGINS` on Render must equal the Vercel address exactly (with `https://`, no trailing slash), and the redeploy must be finished. Check that `<render-address>/api/health` answers. |
| Vercel warns about a public prefix when saving `VITE_API_BASE_URL` | Expected. Set the variable type to **Config**; the value is a public address, and the `VITE_` prefix must stay. |
| `git push` rejected: *remote contains work that you do not have* | `git pull --no-rebase --no-edit`, resolve any conflict, then `git push`. Do not force-push. |

---

## 14. Ideas for later

* Use column cardinality in index suggestions (today they follow the equality → sort → range rule only).
* Export a PDF report of an analysis (Markdown copy already exists).
* Optional rate limiting, and an optional login for private deployments.
* Support more dialects (PostgreSQL `EXPLAIN`).
* Cover more of `UNION` (the step-by-step flow covers the first `SELECT` and summarises the rest).

**Known limits:** explanations come from parsing the SQL text plus MySQL's `EXPLAIN`. They are guidance, not a replacement for measuring on production-sized data, and optimizer behaviour differs between MySQL versions. All row counts and costs are estimates from table statistics. Triggers and indexes are explained from their definition, because MySQL cannot `EXPLAIN` objects that do not exist yet. Up to four sandboxes run at once.

---

## 15. Author

**Adam**

* GitHub: [@Adam-104](https://github.com/Adam-104)
* LinkedIn: [linkedin.com/in/alamuriadam](https://www.linkedin.com/in/alamuriadam)
* Email: alamuriadam300@gmail.com

Repository: <https://github.com/Adam-104/MySQL-debugger>

---

## 16. License

MIT. See [LICENSE](LICENSE).

---

## 17. Changelog

### December 2026: database moved from Aiven to MySQL inside the Render container

* Aiven announced that its free MySQL plan is switched off and its data deleted on 21 December 2026.
* Other free "MySQL-compatible" hosts were ruled out. The app parses MySQL's own `EXPLAIN` and `EXPLAIN FORMAT=JSON`, which TiDB and MariaDB do not produce in the same form, and PostgreSQL hosts would need a rewrite.
* **New:** `Dockerfile.embedded` runs the API and MySQL 8.0 in one container. The demo data is loaded at image build time, passwords are random on every start, and MySQL listens on `127.0.0.1` only.
* **Removed:** the separate database service and the `DB_*` / `APP_SANDBOX_SCHEMAS` settings on Render. Only `APP_CORS_ORIGINS` remains.
* **Why nothing needs migrating:** the demo data is generated by `db/01-sample-data.sql` in the repo, so no data had to be exported from Aiven.

### December 2026: new look and a clearer first screen

* Warm off-white and ink theme with one orange accent, IBM Plex Sans and JetBrains Mono (bundled), inline line icons instead of emoji.
* New first screen (`Hero`) with the purpose in one sentence and a one-click slow example.
* The verdict is shown first, with a one-line facts summary.
* Plain-English hover help for technical terms, a one-time "how to read" strip, **Copy as Markdown**.
* Accessibility pass (contrast, labels), no `axe-core` violations in light or dark.

### Earlier

* Vercel (UI) + Render (API) split deployment, with a wake-up ping, retries and a "Waking up the server" notice.
* "What if I add this index?", "Use your own tables", history and share links, light/dark theme.

---

## 18. Performance

* **First page:** about 56 KB of JavaScript gzipped (React about 45 KB plus the app about 11 KB), measured on the current production build.
* **Loaded only when needed:** the code editor (about 140 KB gzipped), the SQL formatter (about 77 KB) and the results view (about 10 KB).
* **Caching:** hashed files in `/assets` are cached for a year by Vercel. The browser opens the API connection early (`preconnect`) and API responses are compressed.
* **Resilience:** every API call has a 70-second timeout and retries on network errors and 502/503/504, so a cold-starting backend usually succeeds without the visitor doing anything.
* **Server:** the free Render instance has 512 MB of memory and a slow CPU. The JVM is limited to `-Xmx170m` with the serial garbage collector, and MySQL runs with the performance schema off and a 48 MB buffer pool.
