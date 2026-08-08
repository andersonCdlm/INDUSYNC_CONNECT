const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL, // postgres://user:pass@postgres:5432/indusync
});

pool.query('SELECT NOW()', (err) => {
  if (err) console.error('❌ Error al conectar a PostgreSQL:', err.stack);
  else console.log('✅ Conectado a PostgreSQL desde backend_manage');
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};