# ============================================================================
# INDUSYNC CONNECT - Backend Analytics (FastAPI + PostgreSQL)
# Autor: Luis Anderson Tique Pinto - Ficha 2977389
# ============================================================================
# KPIs de mantenimiento (Ficha Técnica N°3): MTBF, MTTR, Disponibilidad.
# Dentro de Docker la BD se alcanza por el nombre del servicio: "postgres".
# Conexión perezosa (por petición) => nunca se estrella al arrancar.
# ============================================================================

import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import psycopg2
from psycopg2.extras import RealDictCursor

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "postgres"),
    "port": int(os.getenv("DB_PORT", "5432")),
    "user": os.getenv("DB_USER", "postgres"),
    "password": os.getenv("DB_PASSWORD", ""),
    "dbname": os.getenv("DB_NAME", "indusync"),
}

app = FastAPI(
    title="INDUSYNC CONNECT - Analytics",
    description="KPIs de flota: MTBF, MTTR, Disponibilidad",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def query(sql_text):
    conn = psycopg2.connect(**DB_CONFIG)
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(sql_text)
            return cur.fetchall()
    finally:
        conn.close()


@app.get("/")
def root():
    return {"servicio": "backend_analytics", "estado": "operativo"}


@app.get("/api/health")
def health():
    return {"success": True, "message": "Analytics operativo"}


@app.get("/api/kpis")
def kpis():
    """MTBF, MTTR y Disponibilidad de flota en una sola llamada."""
    try:
        mtbf = query("""
            SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (siguiente - timestamp_alerta)) / 3600.0), 0) AS mtbf_horas
            FROM (SELECT timestamp_alerta,
                         LEAD(timestamp_alerta) OVER (PARTITION BY id_dispositivo ORDER BY timestamp_alerta) AS siguiente
                  FROM indusync.alertas) t
            WHERE siguiente IS NOT NULL;""")
        mttr = query("""
            SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (timestamp_resolucion - timestamp_alerta)) / 3600.0), 0) AS mttr_horas
            FROM indusync.alertas
            WHERE resuelto = TRUE AND timestamp_resolucion IS NOT NULL;""")
        disp = query("""
            SELECT count(*) FILTER (WHERE estado = 'ACTIVO') * 100.0 / NULLIF(count(*), 0) AS disponibilidad
            FROM indusync.dispositivos;""")
        return {
            "mtbf_horas": float(mtbf[0]["mtbf_horas"]),
            "mttr_horas": float(mttr[0]["mttr_horas"]),
            "disponibilidad_flota": float(disp[0]["disponibilidad"] or 0),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/telemetria/ultima")
def ultima_telemetria():
    """Última lectura de cada dispositivo."""
    try:
        return query("""
            SELECT DISTINCT ON (id_dispositivo)
                   id_dispositivo, timestamp_lectura, presion_max, temperatura_max,
                   rms_vibracion, corriente_avg, estado_conexion
            FROM indusync.telemetria
            ORDER BY id_dispositivo, timestamp_lectura DESC;""")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))