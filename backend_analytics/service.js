const { Pool } = require('pg');
require('dotenv').config();

// Configurar el pool de conexiones usando las variables del .env
const pool = new Pool({
    user: process.env.DB_USER,
    host: 'localhost', // o el nombre del servicio en docker (ej: 'db')
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: 5432,
});

// Probar la conexión
pool.connect((err, client, release) => {
    if (err) {
        return console.error('Error al conectar a la base de datos:', err.stack);
    }
    console.log('¡Conectado exitosamente a PostgreSQL desde Node.js!');
    release();
});

module.exports = pool;