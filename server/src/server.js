const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const app = require('./app');
const { initializeDatabase } = require('./config/init-db');

const port = Number(process.env.PORT || 4000);
const host = '0.0.0.0';

async function start() {
  await initializeDatabase();
  app.listen(port, host, () => {
    console.log(`Aurora Notes API listening on ${host}:${port}`);
  });
}

start().catch((error) => {
  console.error('Failed to initialize Aurora Notes:', error.message);
  process.exit(1);
});
