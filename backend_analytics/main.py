# ============================================================================
# INDUSYNC CONNECT - Backend Analytics (FastAPI + PostgreSQL)
# Autor: Luis Anderson Tique Pinto
# ============================================================================
# KPIs de flota (Ficha Técnica N°3): MTBF, MTTR, Disponibilidad.
# Fuente única de verdad: las VISTAS de init.sql v3
# (vw_kpis_mantenimiento, vw_alertas_pendientes, vw_ultima_lectura).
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
    version="1.1.0",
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
    """MTTR, MTBF, disponibilidad y contadores en una sola llamada (vistas v3)."""
    try:
        filas = query(
            "SELECT mttr_horas, mtbf_horas, disponibilidad_90d "
            "FROM indusync.vw_kpis_mantenimiento"
        )
        mttrs = [f["mttr_horas"] for f in filas if f["mttr_horas"] is not None]
        mtbfs = [f["mtbf_horas"] for f in filas if f["mtbf_horas"] is not None]
        disps = [f["disponibilidad_90d"] for f in filas if f["disponibilidad_90d"] is not None]

        dev = query(
            "SELECT count(*) AS total, "
            "count(*) FILTER (WHERE estado = 'ACTIVO') AS activos "
            "FROM indusync.dispositivos"
        )[0]
        al = query("SELECT count(*) AS p FROM indusync.vw_alertas_pendientes")[0]

        total, activos = dev["total"], dev["activos"]
        return {
            "totalDevices": total,
            "activeDevices": activos,
            "pendingAlerts": al["p"],
            "availability": round(sum(disps) / len(disps), 1) if disps
                            else (round(activos / total * 100) if total else 0),
            "mttr_horas": round(sum(mttrs) / len(mttrs), 1) if mttrs else None,
            "mtbf_horas": round(sum(mtbfs) / len(mtbfs), 1) if mtbfs else None,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/telemetria/ultima")
def ultima_telemetria():
    """Última lectura de cada dispositivo (vista v3, columnas reales)."""
    try:
        return query("SELECT * FROM indusync.vw_ultima_lectura")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))