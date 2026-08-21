const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'postgres',
  port: process.env.DB_PORT || 5432,
  user: process.env.APP_DB_USER,        // indusync_app, no 'postgres'
  password: process.env.APP_DB_PASSWORD,
  database: process.env.DB_NAME || 'indusync',
});

pool.query('SELECT NOW()', (err) => {
  if (err) console.error('❌ Error al conectar a PostgreSQL:', err.stack);
  else console.log('✅ Conectado a PostgreSQL desde backend_manage (indusync_app)');
});

module.exports = {
  query: (text, params) => pool.query(text, params), // solo para consultas SIN contexto de tenant (ej. login)
  pool,
};