"""Módulo de analítica y conexión a base de datos para la telemetría."""

import os
import psycopg2
from dotenv import load_dotenv

# Cargar las variables del archivo .env
load_dotenv()

try:
    # Establecer la conexión
    connection = psycopg2.connect(
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        host="localhost",
        port="5432",
        database=os.getenv("DB_NAME")
    )
    
    cursor = connection.cursor()
    print("¡Conectado exitosamente a PostgreSQL desde Python!")
    
    # Ejemplo de consulta rápida
    cursor.execute("SELECT version();")
    db_version = cursor.fetchone()
    print(f"Versión de la Base de Datos: {db_version}")

    cursor.close()
    connection.close()

except (Exception, psycopg2.Error) as error:
    print("Error al conectar a PostgreSQL:", error)