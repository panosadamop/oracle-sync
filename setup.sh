#!/bin/bash
set -e

echo "=== Oracle Sync Manager Setup ==="
echo ""

# Check prerequisites
command -v docker >/dev/null 2>&1 || { echo "Docker is required. Please install Docker first."; exit 1; }
command -v node >/dev/null 2>&1 || { echo "Node.js is required. Please install Node.js 18+."; exit 1; }
command -v mvn >/dev/null 2>&1 || { echo "Maven is required. Please install Maven 3.9+."; exit 1; }

echo "1. Starting MongoDB with Docker Compose..."
docker compose up -d mongodb
echo "   MongoDB started at localhost:27017"
echo ""

echo "2. Installing frontend dependencies..."
cd frontend
npm install
cd ..
echo ""

echo "3. Building backend..."
cd backend
mvn clean package -DskipTests -q
cd ..
echo ""

echo "=== Setup complete! ==="
echo ""
echo "NEXT STEPS:"
echo ""
echo "  1. Edit backend/src/main/resources/application.yml"
echo "     Set your Oracle 12 (source) and Oracle 19 (target) connection details"
echo ""
echo "  2. Start the backend:"
echo "     cd backend && mvn spring-boot:run"
echo ""
echo "  3. Start the frontend (in a new terminal):"
echo "     cd frontend && npm run dev"
echo ""
echo "  4. Open http://localhost:5173 in your browser"
echo ""
echo "  Optional: Access MongoDB UI at http://localhost:8081"
echo ""
