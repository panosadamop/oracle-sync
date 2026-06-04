#!/bin/bash
# Oracle Sync Manager — start all services

set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$ROOT_DIR/logs"
BACKEND_LOG="$LOG_DIR/backend.log"
FRONTEND_LOG="$LOG_DIR/frontend.log"

BACKEND_PORT=8080
FRONTEND_PORT=5173

# ── Colours ────────────────────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'

info()    { echo -e "${CYAN}▸${RESET} $*"; }
ok()      { echo -e "${GREEN}✓${RESET} $*"; }
warn()    { echo -e "${YELLOW}⚠${RESET} $*"; }
error()   { echo -e "${RED}✗${RESET} $*"; }
section() { echo -e "\n${BOLD}$*${RESET}"; }

# ── PID tracking ───────────────────────────────────────────────────────────────
PIDS=()

cleanup() {
    echo ""
    section "Shutting down Oracle Sync Manager..."
    for pid in "${PIDS[@]}"; do
        if kill -0 "$pid" 2>/dev/null; then
            kill "$pid" 2>/dev/null && ok "Stopped process $pid"
        fi
    done
    info "Logs saved to $LOG_DIR/"
    echo ""
}

trap cleanup EXIT INT TERM

# ── Prerequisite checks ────────────────────────────────────────────────────────
section "Checking prerequisites..."

check_cmd() {
    if command -v "$1" &>/dev/null; then
        ok "$1 found"
    else
        error "$1 not found — please install it before running"
        exit 1
    fi
}

check_cmd docker
check_cmd mvn
check_cmd node
check_cmd npm

JAVA_VERSION=$(java -version 2>&1 | awk -F '"' '/version/ {print $2}' | cut -d. -f1)
if [ "$JAVA_VERSION" -lt 21 ] 2>/dev/null; then
    error "Java 21+ required (found Java $JAVA_VERSION)"
    exit 1
fi
ok "Java $JAVA_VERSION found"

NODE_VERSION=$(node --version | tr -d 'v' | cut -d. -f1)
if [ "$NODE_VERSION" -lt 18 ] 2>/dev/null; then
    error "Node.js 18+ required (found Node $NODE_VERSION)"
    exit 1
fi
ok "Node.js $NODE_VERSION found"

# ── Check Oracle connection config ─────────────────────────────────────────────
APP_YML="$ROOT_DIR/backend/src/main/resources/application.yml"
if grep -q "source-host" "$APP_YML" || grep -q "target-host" "$APP_YML"; then
    warn "Oracle connection strings appear to be placeholder values."
    warn "Edit $APP_YML before running migrations."
    echo ""
fi

# ── Create log directory ───────────────────────────────────────────────────────
mkdir -p "$LOG_DIR"

# ── 1. MongoDB ─────────────────────────────────────────────────────────────────
section "Starting MongoDB..."

if docker ps --format '{{.Names}}' | grep -q "oracle-sync-mongo"; then
    ok "MongoDB container already running"
else
    docker compose -f "$ROOT_DIR/docker-compose.yml" up -d mongodb
    info "Waiting for MongoDB to be ready..."
    for i in $(seq 1 30); do
        if docker exec oracle-sync-mongo mongosh --quiet --eval "db.adminCommand('ping')" &>/dev/null; then
            ok "MongoDB is ready"
            break
        fi
        if [ "$i" -eq 30 ]; then
            error "MongoDB did not start in time. Check: docker logs oracle-sync-mongo"
            exit 1
        fi
        sleep 1
    done
fi

# ── 2. Backend ─────────────────────────────────────────────────────────────────
section "Starting Spring Boot backend..."

# Kill anything already on port 8080
if lsof -ti tcp:$BACKEND_PORT &>/dev/null; then
    warn "Port $BACKEND_PORT is already in use — killing existing process"
    kill -9 "$(lsof -ti tcp:$BACKEND_PORT)" 2>/dev/null || true
    sleep 1
fi

info "Building backend (first run may take a few minutes)..."
cd "$ROOT_DIR/backend"
mvn -q dependency:resolve 2>>"$BACKEND_LOG" || true

info "Launching backend — logs: $BACKEND_LOG"
mvn spring-boot:run >> "$BACKEND_LOG" 2>&1 &
BACKEND_PID=$!
PIDS+=($BACKEND_PID)

info "Waiting for backend on port $BACKEND_PORT..."
for i in $(seq 1 60); do
    if curl -sf "http://localhost:$BACKEND_PORT/api/schedules" &>/dev/null; then
        ok "Backend is ready at http://localhost:$BACKEND_PORT"
        break
    fi
    if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
        error "Backend process died. Check logs: $BACKEND_LOG"
        tail -20 "$BACKEND_LOG"
        exit 1
    fi
    if [ "$i" -eq 60 ]; then
        error "Backend did not start in 60 s. Check logs: $BACKEND_LOG"
        tail -20 "$BACKEND_LOG"
        exit 1
    fi
    sleep 1
done

# ── 3. Frontend ────────────────────────────────────────────────────────────────
section "Starting React frontend..."

cd "$ROOT_DIR/frontend"

if [ ! -d node_modules ]; then
    info "Installing npm dependencies..."
    npm install --silent
fi

# Kill anything already on port 5173
if lsof -ti tcp:$FRONTEND_PORT &>/dev/null; then
    warn "Port $FRONTEND_PORT is already in use — killing existing process"
    kill -9 "$(lsof -ti tcp:$FRONTEND_PORT)" 2>/dev/null || true
    sleep 1
fi

info "Launching frontend — logs: $FRONTEND_LOG"
npm run dev >> "$FRONTEND_LOG" 2>&1 &
FRONTEND_PID=$!
PIDS+=($FRONTEND_PID)

info "Waiting for frontend on port $FRONTEND_PORT..."
for i in $(seq 1 30); do
    if curl -sf "http://localhost:$FRONTEND_PORT" &>/dev/null; then
        ok "Frontend is ready at http://localhost:$FRONTEND_PORT"
        break
    fi
    if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
        error "Frontend process died. Check logs: $FRONTEND_LOG"
        tail -10 "$FRONTEND_LOG"
        exit 1
    fi
    if [ "$i" -eq 30 ]; then
        error "Frontend did not start in 30 s. Check logs: $FRONTEND_LOG"
        exit 1
    fi
    sleep 1
done

# ── Ready ──────────────────────────────────────────────────────────────────────
echo ""
echo -e "${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}"
echo -e "${BOLD}  Oracle Sync Manager is running${RESET}"
echo -e "${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}"
echo ""
echo -e "  UI          →  ${CYAN}http://localhost:$FRONTEND_PORT${RESET}"
echo -e "  API         →  ${CYAN}http://localhost:$BACKEND_PORT/api${RESET}"
echo -e "  MongoDB UI  →  ${CYAN}http://localhost:8081${RESET}  (optional)"
echo ""
echo -e "  Backend log →  $BACKEND_LOG"
echo -e "  Frontend log→  $FRONTEND_LOG"
echo ""
echo -e "  Press ${BOLD}Ctrl+C${RESET} to stop all services"
echo ""

# Try to open browser (macOS / Linux)
if command -v open &>/dev/null; then
    open "http://localhost:$FRONTEND_PORT"
elif command -v xdg-open &>/dev/null; then
    xdg-open "http://localhost:$FRONTEND_PORT" &>/dev/null &
fi

# Tail backend log so the terminal stays alive and shows activity
tail -f "$BACKEND_LOG" &
PIDS+=($!)

wait
