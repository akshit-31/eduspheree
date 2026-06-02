const bcrypt = require('bcrypt');

async function main() {
  const hash = '$2b$10$g4pUMNX4QQiw0dd9cuMUE.MHaHjB/asVwXkBQxOJRQIZNd5ZCthbW';
  const match1 = await bcrypt.compare('School123!', hash);
  const match2 = await bcrypt.compare('password123', hash);
  console.log('School123! matches:', match1);
  console.log('password123 matches:', match2);
}

main().catch(console.error);
