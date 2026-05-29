const path = require('path');
const modulePath = path.resolve(__dirname, '../erp/client/node_modules/socket.io-client');
const { io } = require(modulePath);

console.log('Attempting unauthenticated socket connection to http://localhost:5001...');
const socket = io('http://localhost:5001', {
  transports: ['websocket'],
  reconnection: false
});

socket.on('connect', () => {
  console.log('🔴 BUG STILL PRESENT: Connected successfully without authentication!');
  console.log('Socket ID:', socket.id);
  socket.disconnect();
  process.exit(1);
});

socket.on('connect_error', (err) => {
  console.log('✅ FIX SUCCESSFUL: Connection rejected!');
  console.log('Error message:', err.message);
  process.exit(0);
});

// Set a timeout
setTimeout(() => {
  console.log('Timeout waiting for connection result');
  process.exit(1);
}, 5000);
