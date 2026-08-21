import os
import jwt
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import psycopg2
from psycopg2.extras import RealDictCursor

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "postgres"),
    "port": int(os.getenv("DB_PORT", "5432")),
    "user": os.getenv("APP_DB_USER", "indusync_app"),   # antes: postgres (dueño, sin RLS)
    "password": os.getenv("APP_DB_PASSWORD", ""),
    "dbname": os.getenv("DB_NAME", "indusync"),
}

JWT_SECRET = os.getenv("JWT_SECRET")
if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET no está definido — este servicio no puede validar tokens sin él")

ALLOWED_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")

app = FastAPI(
    title="INDUSYNC CONNECT - Analytics",
    description="KPIs de flota: MTBF, MTTR, Disponibilidad",
    version="1.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,   # antes: ["*"] — cualquiera podía llamar al servicio
    allow_methods=["GET"],
    allow_headers=["Authorization", "Content-Type"],
)

security = HTTPBearer()


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Verifica el JWT firmado por backend_manage. Mismo JWT_SECRET en ambos servicios."""
    try:
        return jwt.decode(credentials.credentials, JWT_SECRET, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")


def query(sql_text, user):
    """Conecta como indusync_app y setea el contexto de tenant ANTES de la consulta
    — mismo patrón que attachTenantClient en backend_manage."""
    conn = psycopg2.connect(**DB_CONFIG)
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            es_admin = user.get("role") == "ADMIN_INDUSYNC"
            id_empresa = user.get("id_empresa")
            cur.execute("SELECT set_config('app.es_admin', %s, false)", ("true" if es_admin else "false",))
            cur.execute("SELECT set_config('app.id_empresa', %s, false)",
                        (str(id_empresa) if id_empresa is not None else "",))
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
def kpis(user: dict = Depends(get_current_user)):
    """MTTR, MTBF, disponibilidad y contadores — ya filtrados por empresa vía RLS."""
    try:
        filas = query(
            "SELECT mttr_horas, mtbf_horas, disponibilidad_90d "
            "FROM indusync.vw_kpis_mantenimiento", user)
        mttrs = [f["mttr_horas"] for f in filas if f["mttr_horas"] is not None]
        mtbfs = [f["mtbf_horas"] for f in filas if f["mtbf_horas"] is not None]
        disps = [f["disponibilidad_90d"] for f in filas if f["disponibilidad_90d"] is not None]

        dev = query(
            "SELECT count(*) AS total, "
            "count(*) FILTER (WHERE estado = 'ACTIVO') AS activos "
            "FROM indusync.dispositivos", user)[0]
        al = query("SELECT count(*) AS p FROM indusync.vw_alertas_pendientes", user)[0]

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
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/telemetria/ultima")
def ultima_telemetria(user: dict = Depends(get_current_user)):
    """Última lectura de cada dispositivo — ya filtrada por empresa vía RLS."""
    try:
        return query("SELECT * FROM indusync.vw_ultima_lectura", user)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))