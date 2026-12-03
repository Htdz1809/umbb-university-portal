require('dotenv').config({ quiet: true });

const config = require('./src/config');
const db = require('./src/db');
const { createApp } = require('./src/app');

async function start() {
  await db.initDatabase();

  const app = createApp();
  app.listen(config.port, '0.0.0.0', () => {
    console.log('Server running on port ' + config.port);
  });
}

process.on('SIGTERM', () => process.exit(0));
process.on('SIGINT', () => process.exit(0));

start().catch((err) => {
  console.error('Startup error:', err.message);
  process.exit(1);
});
