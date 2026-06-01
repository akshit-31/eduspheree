#!/bin/bash

# EduSphere Startup Script
# Runs both Admin and ERP servers

echo "🚀 Starting EduSphere Multi-Tenant ERP System"
echo "=============================================="

# Load NVM
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

# Check Node version
NODE_VERSION=$(node --version)
echo "📦 Node.js: $NODE_VERSION"

# Start Admin Server
echo ""
echo "🔧 Starting Admin Portal Server..."
cd /Users/shivamgupta/edusphere-erp/edusphere-erp-latest/Admin/server-nest
npm install
npm run start:dev &
ADMIN_PID=$!

# Wait a bit
sleep 2

# Start School ERP Server
echo ""
echo "🏫 Starting School ERP Server..."
cd /Users/shivamgupta/edusphere-erp/edusphere-erp-latest/erp/server
npm install
npm run start:dev &
ERP_PID=$!

echo ""
echo "✅ Both servers started!"
echo ""
echo "Press Ctrl+C to stop both servers"
echo ""

# Wait for both processes
wait $ADMIN_PID $ERP_PID
