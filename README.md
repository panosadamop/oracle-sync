# Oracle Sync Manager

A full-stack application for synchronising data from an **Oracle 12c** database to an **Oracle 19c** database across multiple schemas and thousands of tables. It supports configurable bulk processing, column-level data transformations, scheduled jobs, and real-time logging — all managed through a browser-based UI.

---

## Table of Contents

- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [UI Guide](#ui-guide)
  - [Dashboard](#dashboard)
  - [Table Mappings](#table-mappings)
  - [Column Mappings](#column-mappings)
  - [Transformation Rules](#transformation-rules)
  - [Scheduler](#scheduler)
  - [Logs](#logs)
- [Transformation Types](#transformation-types)
- [Cron Expression Format](#cron-expression-format)
- [REST API Reference](#rest-api-reference)
- [Project Structure](#project-structure)
- [Troubleshooting](#troubleshooting)

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser  ·  React + Vite + shadcn/ui  (localhost:5173)         │
│                                                                   │
│  Dashboard │ Table Mappings │ Transformations │ Scheduler │ Logs │
└──────────────────────┬──────────────────────────────────────────┘
                       │ HTTP / SSE  (/api/*)
┌──────────────────────▼──────────────────────────────────────────┐
│  Spring Boot 3.3 + Java 21  (localhost:8080)                    │
│                                                                   │
│  MetadataService      ─── introspects Oracle ALL_TAB_COLUMNS    │
│  MigrationEngine      ─── bulk SELECT → transform → INSERT/MERGE│
│  TransformationService ── SpEL expression engine + 11 types     │
│  SchedulerService     ─── dynamic CronTrigger / ScheduledFuture │
│  LogBroadcastService  ─── SSE fan-out to connected clients      │
└──────┬───────────────────────────────────┬───────────────────────┘
       │ JDBC (HikariCP)                   │ Spring Data MongoDB
       │                                   │
┌──────▼──────┐   ┌──────────────┐   ┌────▼──────────────────────┐
│  Oracle 12c │   │  Oracle 19c  │   │  MongoDB 7                │
│  (source)   │   │  (target)    │   │  table_mappings           │
└─────────────┘   └──────────────┘   │  transformation_rules     │
                                      │  schedule_configs         │
                                      │  migration_jobs           │
                                      │  migration_logs           │
                                      └───────────────────────────┘
```

**Key design decisions:**

| Concern | Decision |
|---|---|
| Oracle pagination | `OFFSET ? ROWS FETCH NEXT ? ROWS ONLY` (Oracle 12c+) |
| Upsert | `MERGE INTO … USING (SELECT … FROM DUAL) …` per row |
| Dynamic scheduling | `ThreadPoolTaskScheduler` + `ConcurrentHashMap<id, ScheduledFuture>` |
| Live logs | Server-Sent Events (`SseEmitter`) — no polling, no WebSocket |
| Transformation expressions | Spring SpEL with `#value` variable, expression cache |
| Config persistence | MongoDB — flexible schema for transformation `config` maps |

---

## Prerequisites

| Tool | Minimum version | Notes |
|---|---|---|
| Java (JDK) | 21 | `java -version` |
| Maven | 3.9 | `mvn -version` |
| Node.js | 18 | `node --version` |
| npm | 9 | bundled with Node.js |
| Docker | 24 | for MongoDB |
| Oracle JDBC | automatic | `ojdbc11` pulled from Maven Central |

Oracle Instant Client is **not** required — `ojdbc11` is a pure-Java driver.

---

## Quick Start

```bash
# Clone / navigate to the project
cd oracle-sync

# Make scripts executable
chmod +x run.sh setup.sh

# Configure Oracle connections first (see Configuration section)
nano backend/src/main/resources/application.yml

# Start everything in one command
./run.sh
```

The script will:
1. Start MongoDB via Docker Compose
2. Build and launch the Spring Boot backend
3. Install npm packages and launch the React frontend
4. Open your browser at `http://localhost:5173`

---

## Configuration

All configuration lives in `backend/src/main/resources/application.yml`.

### Oracle Connections

```yaml
oracle:
  source:
    # Oracle 12c — the database you are migrating FROM
    url: jdbc:oracle:thin:@//your-host:1521/YOUR_SERVICE_NAME
    username: your_user
    password: your_password

  target:
    # Oracle 19c — the database you are migrating TO
    url: jdbc:oracle:thin:@//your-host:1521/YOUR_SERVICE_NAME
    username: your_user
    password: your_password
```

**URL formats supported:**

```
# Service name (recommended)
jdbc:oracle:thin:@//host:port/service_name

# SID (legacy)
jdbc:oracle:thin:@host:port:SID

# TNS alias (requires tnsnames.ora on classpath or TNS_ADMIN env var)
jdbc:oracle:thin:@//host:port/service_name?TNS_ADMIN=/path/to/tns
```

### Connection Pool (optional tuning)

```yaml
oracle:
  source:
    pool:
      minimum-idle: 2
      maximum-pool-size: 10       # increase for large parallel workloads
      connection-timeout: 30000   # ms
```

### Migration Defaults

```yaml
migration:
  default-bulk-size: 1000    # rows per batch (overridable per-mapping)
  max-bulk-size: 10000       # hard cap
  async:
    core-pool-size: 4        # concurrent table migrations
    max-pool-size: 8
```

### MongoDB

```yaml
spring:
  data:
    mongodb:
      uri: mongodb://admin:password@localhost:27017/oracle_sync?authSource=admin
```

Change the credentials to match what you set in `docker-compose.yml`.

---

## Running the Application

### Option A — All-in-one (recommended)

```bash
./run.sh
```

Logs are written to `logs/backend.log` and `logs/frontend.log`.  
Press **Ctrl+C** to stop all services cleanly.

### Option B — Individual services

```bash
# Terminal 1 — MongoDB
docker compose up -d

# Terminal 2 — Backend
cd backend
mvn spring-boot:run

# Terminal 3 — Frontend
cd frontend
npm install   # first time only
npm run dev
```

### Option C — Production build

```bash
# Build frontend static files
cd frontend && npm run build

# Serve from backend (copy dist/ to src/main/resources/static/)
cp -r frontend/dist/* backend/src/main/resources/static/

# Package and run as a single JAR
cd backend && mvn clean package -DskipTests
java -jar target/oracle-sync-backend-1.0.0.jar
```

---

## UI Guide

### Dashboard

The landing page gives a real-time overview:

- **Stats cards** — total mappings, active schedules, job count, rows synced
- **Recent Jobs** — last 8 migration jobs with status and row counts
- **Schedules** — current status of each configured schedule
- **Log Activity** — latest 10 log entries across all jobs

---

### Table Mappings

A table mapping defines one **source table → target table** sync pair.

| Field | Description |
|---|---|
| Source Schema / Table | The Oracle 12c schema and table to read from |
| WHERE Clause | Optional SQL filter applied to the source query (e.g. `STATUS = 'ACTIVE'`) |
| Target Schema / Table | The Oracle 19c schema and table to write to |
| Sync Mode | `INSERT` (append), `MERGE` (upsert by primary key), `REPLACE` (truncate + insert) |
| Primary Key Column | Required when Sync Mode is MERGE |
| Bulk Size | Rows fetched and written per batch (1–10 000). Overrides the global default |
| Truncate Before Load | When enabled, `TRUNCATE TABLE` is run on the target before the first batch |
| Enabled | Disabled mappings are skipped by all schedules |

**Creating a mapping:**
1. Click **New Mapping**
2. Select source schema → table from the Oracle 12c metadata browser
3. Select target schema → table from the Oracle 19c metadata browser
4. Set sync mode and bulk size
5. Click **Save Mapping**, then open **Column Mappings** to configure field-level rules

---

### Column Mappings

Click the **layer icon** on any mapping row to open the column mapping dialog.

- **Auto-map by name** — matches source columns to target columns with the same name (case-insensitive). Unmapped columns are listed but excluded from the migration.
- Each row shows the **source column name**, its Oracle data type, and a dropdown to select the **target column**.
- Assign a **Transformation Rule** to any column (see Transformation Rules below).
- The **On** toggle excludes a column from migration without deleting its mapping.

> Auto-mapping works well for the common case where schemas are identical or nearly identical. For columns with different names, manually select the target column from the dropdown.

---

### Transformation Rules

Reusable transformation rules are defined once and assigned to any number of column mappings.

| Type | What it does | Config keys |
|---|---|---|
| `NONE` | Pass-through — no change | — |
| `TRIM` | Remove leading/trailing whitespace | — |
| `UPPERCASE` | Convert string to uppercase | — |
| `LOWERCASE` | Convert string to lowercase | — |
| `NULL_REPLACE` | Replace `NULL` (or blank) with a fixed value | `defaultValue` |
| `TYPE_CAST` | Cast to `String`, `Integer`, `Long`, `Double`, `BigDecimal`, or `Boolean` | `targetType` |
| `VALUE_MAP` | Map specific values; fallback to default | `mappings` (object), `defaultValue` |
| `EXPRESSION` | Spring SpEL expression; use `#value` for the column value | `expression` |
| `DATE_FORMAT` | Parse a date string and reformat it | `sourcePattern`, `targetPattern` |
| `NUMBER_FORMAT` | Set decimal scale and rounding | `scale`, `roundingMode` |
| `SUBSTRING` | Extract a substring by character index | `start`, `end` |

**Examples:**

```json
// VALUE_MAP — convert Y/N flags to booleans
{ "mappings": { "Y": "true", "N": "false" }, "defaultValue": "false" }

// EXPRESSION — strip prefix from a code field
{ "expression": "#value.substring(4)" }

// DATE_FORMAT — convert YYYYMMDD to ISO
{ "sourcePattern": "yyyyMMdd", "targetPattern": "yyyy-MM-dd" }

// TYPE_CAST — store a numeric code as a string
{ "targetType": "String" }

// NULL_REPLACE — default unknown category
{ "defaultValue": "UNKNOWN" }
```

---

### Scheduler

Schedules define **when** migrations run and **which mappings** to include.

| Field | Description |
|---|---|
| Cron Expression | Spring-format cron (6 fields: `second minute hour day-of-month month day-of-week`) |
| Table Mappings | Leave empty to run **all enabled mappings**; check specific ones to limit scope |
| Bulk Size Override | If set, overrides the per-mapping bulk size for every table in this job |
| Enabled | Toggle to pause/resume the schedule without deleting it |

**Manual trigger:** Click the **Play** button on any schedule row to run it immediately, regardless of the cron schedule. The resulting job appears in the Job History table.

**Job History** auto-refreshes every 5 seconds and shows:
- Job ID (last 8 chars)
- Trigger source (schedule name or `MANUAL`)
- Status with a live progress bar while `RUNNING`
- Start time and wall-clock duration

---

### Logs

The Logs page provides two modes:

**Historical mode** (default)
- Paginated view of all stored log entries
- Filter by log level (`INFO` / `WARN` / `ERROR`) and job ID
- Rows are colour-coded: red for errors, yellow for warnings

**Live mode** (toggle the switch)
- Opens a Server-Sent Events connection to the backend
- Every log entry emitted during a running migration appears in real time
- Up to 500 entries are held in memory; oldest entries are dropped automatically
- The level filter still applies while streaming

Log fields:
- **Timestamp** — ISO datetime of the event
- **Level** — `INFO`, `WARN`, or `ERROR`
- **Job** — short job ID suffix (click to filter)
- **Table** — source schema.table name
- **Message** — human-readable description with row counts and percentages
- **Processed** — cumulative rows processed at the time of this entry
- **Duration** — time taken for this batch in milliseconds

---

## Transformation Types

Full reference for the `config` JSON object of each transformation type:

### `VALUE_MAP`
```json
{
  "mappings": {
    "source_value_1": "target_value_1",
    "source_value_2": "target_value_2"
  },
  "defaultValue": "fallback_if_no_match"
}
```

### `EXPRESSION` (Spring SpEL)
```json
{ "expression": "#value.toString().trim().toUpperCase()" }
```
Available variables: `#value` (the column value, may be `null`).  
Supports any valid SpEL expression. The result replaces the column value.

### `DATE_FORMAT`
```json
{
  "sourcePattern": "dd/MM/yyyy HH:mm:ss",
  "targetPattern": "yyyy-MM-dd'T'HH:mm:ss"
}
```
Uses `java.time.format.DateTimeFormatter` patterns.

### `NUMBER_FORMAT`
```json
{
  "scale": "4",
  "roundingMode": "HALF_UP"
}
```
Valid `roundingMode` values: `UP`, `DOWN`, `CEILING`, `FLOOR`, `HALF_UP`, `HALF_DOWN`, `HALF_EVEN`.

### `SUBSTRING`
```json
{ "start": "0", "end": "8" }
```
Zero-based, end is exclusive. Capped at string length automatically.

### `TYPE_CAST`
```json
{ "targetType": "String" }
```
Supported target types: `String`, `Integer`, `Long`, `Double`, `BigDecimal`, `Boolean`.

### `NULL_REPLACE`
```json
{ "defaultValue": "N/A" }
```
Triggers on `null` values and on blank strings.

---

## Cron Expression Format

Oracle Sync uses **Spring's 6-field cron format** (not the standard 5-field Unix cron):

```
┌──────────── second (0–59)
│ ┌────────── minute (0–59)
│ │ ┌──────── hour (0–23)
│ │ │ ┌────── day of month (1–31)
│ │ │ │ ┌──── month (1–12 or JAN–DEC)
│ │ │ │ │ ┌── day of week (0–7 or SUN–SAT)
│ │ │ │ │ │
* * * * * *
```

**Common presets:**

| Description | Expression |
|---|---|
| Every minute | `0 * * * * *` |
| Every 5 minutes | `0 */5 * * * *` |
| Every 15 minutes | `0 */15 * * * *` |
| Every hour | `0 0 * * * *` |
| Every day at midnight | `0 0 0 * * *` |
| Every day at 2:00 AM | `0 0 2 * * *` |
| Every Sunday at 3:00 AM | `0 0 3 * * SUN` |
| Weekdays at 6:00 AM | `0 0 6 * * MON-FRI` |
| First day of month, 1:00 AM | `0 0 1 1 * *` |

---

## REST API Reference

Base URL: `http://localhost:8080/api`

### Metadata

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/metadata/source/schemas` | List all accessible source schemas |
| `GET` | `/metadata/target/schemas` | List all accessible target schemas |
| `GET` | `/metadata/source/schemas/{schema}/tables` | List tables in a source schema |
| `GET` | `/metadata/target/schemas/{schema}/tables` | List tables in a target schema |
| `GET` | `/metadata/source/schemas/{schema}/tables/{table}/columns` | List source column definitions |
| `GET` | `/metadata/target/schemas/{schema}/tables/{table}/columns` | List target column definitions |
| `GET` | `/metadata/auto-map?sourceSchema=&sourceTable=&targetSchema=&targetTable=` | Auto-generate column mappings by name match |
| `GET` | `/metadata/source/row-count?schema=&table=&whereClause=` | Count source rows (with optional filter) |

### Table Mappings

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/mappings` | List all mappings (filter: `?schema=` or `?enabled=true`) |
| `GET` | `/mappings/{id}` | Get a single mapping |
| `POST` | `/mappings` | Create a new mapping |
| `PUT` | `/mappings/{id}` | Replace a mapping |
| `PATCH` | `/mappings/{id}/toggle` | Toggle enabled/disabled |
| `DELETE` | `/mappings/{id}` | Delete a mapping |

### Transformation Rules

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/transformations` | List all rules (filter: `?type=EXPRESSION`) |
| `GET` | `/transformations/{id}` | Get a single rule |
| `POST` | `/transformations` | Create a rule |
| `PUT` | `/transformations/{id}` | Update a rule |
| `DELETE` | `/transformations/{id}` | Delete a rule |

### Schedules & Jobs

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/schedules` | List all schedules |
| `POST` | `/schedules` | Create a schedule (registers cron immediately) |
| `PUT` | `/schedules/{id}` | Update a schedule (re-registers cron) |
| `DELETE` | `/schedules/{id}` | Delete and cancel a schedule |
| `POST` | `/schedules/{id}/run` | Trigger a schedule immediately |
| `POST` | `/schedules/run-adhoc` | Run specific mappings ad-hoc `{"tableMappingIds":[], "bulkSize":500}` |
| `PATCH` | `/schedules/{id}/enable` | Enable a schedule |
| `PATCH` | `/schedules/{id}/disable` | Disable a schedule |
| `GET` | `/schedules/jobs` | Paginated job history (`?page=0&size=20`) |
| `GET` | `/schedules/jobs/{id}` | Get a specific job |
| `GET` | `/schedules/{id}/jobs` | All jobs for a specific schedule |

### Logs

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/logs` | Paginated logs (filter: `?jobId=`, `?level=ERROR`, `?schema=`, `?table=`, `?from=`, `?to=`) |
| `GET` | `/logs/job/{jobId}` | All logs for a job, ordered by time |
| `GET` | `/logs/stream` | **SSE stream** — subscribe to live log events |
| `DELETE` | `/logs/job/{jobId}` | Delete logs for a completed job |

---

## Project Structure

```
oracle-sync/
├── run.sh                          ← Start everything with one command
├── setup.sh                        ← First-time dependency check and build
├── docker-compose.yml              ← MongoDB + Mongo Express
│
├── backend/
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/oraclesync/
│       │   ├── OracleSyncApplication.java
│       │   ├── config/
│       │   │   ├── OracleDataSourceConfig.java  ← Two HikariCP pools
│       │   │   ├── AsyncConfig.java             ← Thread pool + task scheduler
│       │   │   └── WebConfig.java               ← CORS
│       │   ├── model/                           ← MongoDB documents
│       │   ├── repository/                      ← Spring Data MongoDB repos
│       │   ├── service/
│       │   │   ├── MetadataService.java         ← ALL_TAB_COLUMNS queries
│       │   │   ├── TransformationService.java   ← Rule application engine
│       │   │   ├── MigrationEngine.java         ← Bulk read/transform/write
│       │   │   ├── SchedulerService.java        ← Dynamic cron management
│       │   │   └── LogBroadcastService.java     ← SSE emitter registry
│       │   └── controller/                      ← REST endpoints
│       └── resources/
│           └── application.yml                  ← Oracle + MongoDB config
│
├── frontend/
│   ├── src/
│   │   ├── api/                    ← Axios API clients (one file per domain)
│   │   ├── components/
│   │   │   ├── Layout.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   └── ui/                 ← shadcn/ui components (no CLI needed)
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── TableMapping/       ← List + MappingForm + ColumnMappingDialog
│   │   │   ├── Transformations/    ← List + TransformationForm
│   │   │   ├── Scheduler/          ← List + ScheduleForm
│   │   │   └── Logs/               ← Historical + live SSE viewer
│   │   ├── types/index.ts          ← All TypeScript interfaces
│   │   └── lib/utils.ts            ← cn(), formatDate(), formatNumber()
│   └── package.json
│
└── logs/                           ← Created at runtime by run.sh
    ├── backend.log
    └── frontend.log
```

---

## Troubleshooting

### Backend fails to start

**Symptom:** `logs/backend.log` shows `ORA-01017` or `IO Error`  
**Fix:** Check Oracle connection credentials in `application.yml`. Verify the host is reachable: `telnet your-oracle-host 1521`

**Symptom:** `Port 8080 already in use`  
**Fix:** `run.sh` kills the conflicting process automatically. If running manually: `kill -9 $(lsof -ti tcp:8080)`

**Symptom:** `MongoSocketOpenException`  
**Fix:** MongoDB container isn't running: `docker compose up -d mongodb`

---

### Migration runs but no rows appear in target

1. Check the source WHERE clause on the mapping — it may be filtering all rows
2. Verify the Oracle user has `SELECT` permission on the source table and `INSERT`/`MERGE` permission on the target
3. Check `logs/backend.log` or the Logs page for `ERROR` entries — they include the Oracle SQL error message

---

### Column mapping shows no target columns

The target schema browser calls Oracle's `ALL_TAB_COLUMNS`. The backend Oracle user must have access to the target schema. Either grant `SELECT ANY TABLE` or grant access to specific tables:
```sql
GRANT SELECT ON target_schema.target_table TO sync_user;
```

---

### Schedules don't fire after restart

Schedules are automatically restored from MongoDB on startup via `@PostConstruct`. If a schedule is marked `enabled = true` in the database, it will be re-registered with its cron expression. Check `logs/backend.log` for lines like `Restoring N active schedules`.

---

### Frontend shows "Request failed" errors

The Vite dev server proxies `/api/*` to `http://localhost:8080`. If the backend is not running, all API calls will fail. Start the backend first, then the frontend.

---

### Large tables run out of memory

Reduce the bulk size on the mapping (lower value = less memory per batch) or increase the JVM heap:
```bash
MAVEN_OPTS="-Xmx4g" mvn spring-boot:run
```
