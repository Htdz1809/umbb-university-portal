const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool({ connectionString: config.databaseUrl });

function query(sql, values) {
  return pool.query(sql, values);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForDatabase() {
  for (let i = 1; i <= 30; i++) {
    try {
      await pool.query('SELECT 1');
      console.log('Connected to the database.');
      return;
    } catch (err) {
      console.log('Database not ready, try ' + i + '/30');
      await sleep(2000);
    }
  }
  throw new Error('Could not connect to the database.');
}

async function runSqlFile(fileName) {
  const filePath = path.join(config.rootDir, 'db', fileName);
  const sql = fs.readFileSync(filePath, 'utf8');
  await pool.query(sql);
}

async function initDatabase() {
  await waitForDatabase();
  await runSqlFile('schema.sql');
  await runSqlFile('seed.sql');
  console.log('Database is ready.');
}

module.exports = { pool, query, initDatabase };
