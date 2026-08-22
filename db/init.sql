-- ============================================================================
-- INDUSYNC CONNECT - ESQUEMA DE BASE DE DATOS (init.sql) — VERSIÓN 3.1 FINAL
-- SOLUCIONES INDUSYNC S.A.S.
--
-- Cambios v3 (cierre de hallazgos de sustentación):
--   1. Trigger de OT automática desde alerta CRÍTICA: CREADO (antes era código muerto).
--   2. telemetria.historico: distingue dato en vivo vs. recuperado del buffer offline.
--   3. Row Level Security (multiinquilino) con rol indusync_app + políticas por empresa.
--   4. Particiones relativas a CURRENT_DATE + función de retención (24 meses).
--   5. Índices sobre todas las foráneas (PostgreSQL NO los crea solo).
--   6. Vista vw_maquinas_mudas (alerta anti-sabotaje / desconexión).
--   7. Seed completo: facturas, alertas, movimientos y telemetría histórica.
--
-- Cambios v3.1 (fix hallazgo: alertas/KPIs visibles entre empresas):
--   8. security_invoker = true en TODAS las vistas del dashboard. Sin esto,
--      cada vista se ejecutaba con los privilegios de su DUEÑO (postgres,
--      que tiene BYPASSRLS por ser superusuario) en vez de los del rol que
--      realmente consulta (indusync_app). Esto hacía que /api/kpis y
--      /api/alerts en backend_analytics, y cualquier lectura vía vista en
--      backend_manage, devolvieran datos de TODAS las empresas sin importar
--      app.id_empresa / app.es_admin. Las TABLAS nunca tuvieron este problema
--      (sus políticas RLS ya se aplicaban correctamente); solo las VIEW lo
--      tenían. Requiere PostgreSQL 15+. No destructivo: no toca datos,
--      políticas ni triggers existentes.
--
-- NOTA BACKEND: el suscriptor Node debe insertar alertas con
--   ON CONFLICT DO NOTHING  (la deduplicación es un índice único parcial).
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS indusync;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 0. HELPER DE TENANT (usado por las políticas RLS)
-- ============================================================================
CREATE OR REPLACE FUNCTION indusync.tenant_ok(p_id_empresa INTEGER)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE AS $$
BEGIN
    IF COALESCE(current_setting('app.es_admin', true), 'false') = 'true' THEN
        RETURN TRUE;                                   -- ADMIN_INDUSYNC ve todo
    END IF;
    RETURN p_id_empresa =
        NULLIF(current_setting('app.id_empresa', true), '')::INTEGER;
END; $$;

-- ============================================================================
-- 1. ORGANIZACIONES, ROLES Y USUARIOS (Multiempresa SaaS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.empresas (
    id_empresa SERIAL PRIMARY KEY,
    nombre_empresa VARCHAR(100) NOT NULL,
    nit VARCHAR(20) UNIQUE,
    direccion VARCHAR(200),
    telefono VARCHAR(20),
    email_contacto VARCHAR(100),
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    activo BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS indusync.roles (
    id_rol SERIAL PRIMARY KEY,
    nombre_rol VARCHAR(30) UNIQUE NOT NULL,
    descripcion TEXT
);

INSERT INTO indusync.roles (nombre_rol, descripcion) VALUES
('ADMIN_INDUSYNC', 'Control total del sistema, todas las empresas'),
('ADMIN_EMPRESA', 'Administra su empresa, usuarios y máquinas propias'),
('TECNICO', 'Cierra órdenes de trabajo y accede a mantenimiento'),
('CLIENTE_LECTURA', 'Solo visualización de su dashboard, sin edición')
ON CONFLICT (nombre_rol) DO NOTHING;

CREATE TABLE IF NOT EXISTS indusync.usuarios (
    id_usuario SERIAL PRIMARY KEY,
    nombre_usuario VARCHAR(50) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    id_rol INTEGER REFERENCES indusync.roles(id_rol),
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa), -- NULL si ADMIN_INDUSYNC
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso TIMESTAMP,
    activo BOOLEAN DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS idx_usuarios_empresa ON indusync.usuarios (id_empresa);

-- ============================================================================
-- 2. DISPOSITIVOS (HARDWARE IoT) + ESPECIFICACIONES DE LA MÁQUINA FÍSICA
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.dispositivos (
    id_dispositivo VARCHAR(50) PRIMARY KEY,
    nombre_maquina VARCHAR(100) NOT NULL,
    ubicacion_obra VARCHAR(150),
    estado VARCHAR(20) DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO','INACTIVO','MANTENIMIENTO')),
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa),
    fecha_instalacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultima_conexion TIMESTAMP,
    firmware_version VARCHAR(20) DEFAULT '1.0.0',
    garantia_hasta DATE
);
CREATE INDEX IF NOT EXISTS idx_dispositivos_empresa ON indusync.dispositivos (id_empresa);

CREATE TABLE IF NOT EXISTS indusync.especificaciones_maquina (
    id_dispositivo VARCHAR(50) PRIMARY KEY REFERENCES indusync.dispositivos(id_dispositivo) ON DELETE CASCADE,
    marca VARCHAR(50),
    modelo VARCHAR(50),
    numero_serie VARCHAR(50),
    tipo_maquina VARCHAR(100) DEFAULT 'Motobomba de concreto',
    capacidad_m3h DECIMAL(6,2),
    presion_max_bar DECIMAL(8,2),
    potencia_motor_hp INTEGER,
    tipo_energia VARCHAR(30),
    fecha_fabricacion DATE
);

-- ============================================================================
-- 3. TELEMETRÍA (PARTICIONADA POR MES) + BUFFER OFFLINE (histórico)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.telemetria (
    id_telemetria BIGSERIAL,
    timestamp_lectura TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_dispositivo VARCHAR(50) NOT NULL REFERENCES indusync.dispositivos(id_dispositivo),
    payload_raw JSONB NOT NULL,                          -- auditoría
    presion DECIMAL(8,2),
    corriente DECIMAL(8,2),
    temperatura DECIMAL(6,2),
    vibracion DECIMAL(8,4),
    alerta BOOLEAN DEFAULT FALSE,
    motivo_alerta VARCHAR(100),
    nivel_riesgo VARCHAR(20),
    porcentaje_riesgo DECIMAL(5,1),
    estado_conexion VARCHAR(20) DEFAULT 'EN_LINEA',
    historico BOOLEAN NOT NULL DEFAULT FALSE,            -- TRUE = recuperado del buffer offline
    PRIMARY KEY (id_telemetria, timestamp_lectura)
) PARTITION BY RANGE (timestamp_lectura);

CREATE OR REPLACE FUNCTION indusync.extraer_campos_telemetria()
RETURNS TRIGGER AS $$
BEGIN
    NEW.presion           := (NEW.payload_raw->>'presion')::DECIMAL;
    NEW.corriente         := (NEW.payload_raw->>'corriente')::DECIMAL;
    NEW.temperatura       := (NEW.payload_raw->>'temperatura')::DECIMAL;
    NEW.vibracion         := (NEW.payload_raw->>'vibracion')::DECIMAL;
    NEW.alerta            := COALESCE((NEW.payload_raw->>'alerta')::BOOLEAN, FALSE);
    NEW.motivo_alerta     := NEW.payload_raw->>'motivo';
    NEW.nivel_riesgo      := NEW.payload_raw->>'nivel_riesgo';
    NEW.porcentaje_riesgo := (NEW.payload_raw->>'porcentaje_riesgo')::DECIMAL;
    NEW.historico         := COALESCE((NEW.payload_raw->>'hist')::BOOLEAN, FALSE);
    RETURN NEW;
END; $$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_extraer_telemetria
BEFORE INSERT ON indusync.telemetria
FOR EACH ROW EXECUTE FUNCTION indusync.extraer_campos_telemetria();

-- Particiones: 2 meses atrás + 12 adelante (relativas a HOY)
DO $$
DECLARE v_date TIMESTAMP; v_month TEXT;
BEGIN
    FOR i IN -2..12 LOOP
        v_date  := DATE_TRUNC('month', CURRENT_DATE) + (i || ' months')::INTERVAL;
        v_month := TO_CHAR(v_date, 'YYYY_MM');
        EXECUTE format('CREATE TABLE IF NOT EXISTS indusync.telemetria_%s
                        PARTITION OF indusync.telemetria
                        FOR VALUES FROM (%L) TO (%L)',
                        v_month, v_date, v_date + INTERVAL '1 month');
    END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS indusync.telemetria_default
PARTITION OF indusync.telemetria DEFAULT;

CREATE OR REPLACE FUNCTION indusync.crear_particion_siguiente_mes()
RETURNS VOID AS $$
DECLARE
    v_date TIMESTAMP := DATE_TRUNC('month', CURRENT_DATE + INTERVAL '2 months');
    v_month TEXT := TO_CHAR(v_date, 'YYYY_MM');
BEGIN
    EXECUTE format('CREATE TABLE IF NOT EXISTS indusync.telemetria_%s
                    PARTITION OF indusync.telemetria
                    FOR VALUES FROM (%L) TO (%L)', v_month, v_date, v_date + INTERVAL '1 month');
END; $$ LANGUAGE plpgsql;

-- Retención: elimina particiones de hace más de N meses (llamar con cron mensual)
CREATE OR REPLACE FUNCTION indusync.depurar_particiones_antiguas(p_meses_a_conservar INTEGER DEFAULT 24)
RETURNS TABLE(particion_eliminada TEXT) AS $$
DECLARE
    r RECORD; v_cutoff DATE; v_part_date DATE;
BEGIN
    v_cutoff := DATE_TRUNC('month', CURRENT_DATE) - (p_meses_a_conservar || ' months')::INTERVAL;
    FOR r IN SELECT c.relname
            FROM pg_inherits i
            JOIN pg_class c ON c.oid = i.inhrelid
            JOIN pg_class p ON p.oid = i.inhparent
            WHERE p.relname = 'telemetria' AND c.relname ~ '^telemetria_\d{4}_\d{2}$'
    LOOP
        v_part_date := TO_DATE(SUBSTRING(r.relname FROM 'telemetria_(\d{4}_\d{2})'), 'YYYY_MM');
        IF v_part_date < v_cutoff THEN
            EXECUTE format('ALTER TABLE indusync.telemetria DETACH PARTITION indusync.%I', r.relname);
            EXECUTE format('DROP TABLE indusync.%I', r.relname);
            particion_eliminada := r.relname;
            RETURN NEXT;
        END IF;
    END LOOP;
END; $$ LANGUAGE plpgsql;

CREATE INDEX IF NOT EXISTS idx_telemetria_dispositivo_time ON indusync.telemetria (id_dispositivo, timestamp_lectura DESC);
CREATE INDEX IF NOT EXISTS idx_telemetria_payload ON indusync.telemetria USING GIN (payload_raw);
CREATE INDEX IF NOT EXISTS idx_telemetria_historico ON indusync.telemetria (id_dispositivo, timestamp_lectura DESC) WHERE historico;

-- ============================================================================
-- 4. ALERTAS (deduplicadas)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.alertas (
    id_alerta SERIAL PRIMARY KEY,
    timestamp_alerta TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    timestamp_resolucion TIMESTAMP,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    tipo_alerta VARCHAR(50) NOT NULL,
    valor_lectura DECIMAL(8,2),
    descripcion TEXT,
    severidad VARCHAR(20) DEFAULT 'MEDIA' CHECK (severidad IN ('BAJA','MEDIA','ALTA','CRITICA')),
    resuelto BOOLEAN DEFAULT FALSE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_alertas_dedupe
    ON indusync.alertas (id_dispositivo, tipo_alerta, (date_trunc('minute', timestamp_alerta)))
    WHERE resuelto = FALSE;
CREATE INDEX IF NOT EXISTS idx_alertas_pendientes ON indusync.alertas (id_dispositivo) WHERE resuelto = FALSE;
CREATE INDEX IF NOT EXISTS idx_alertas_dispositivo ON indusync.alertas (id_dispositivo);

-- ============================================================================
-- 5. MANTENIMIENTO / ÓRDENES DE TRABAJO (ciclo de vida completo)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.mantenimientos (
    id_mantenimiento SERIAL PRIMARY KEY,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    id_alerta INTEGER REFERENCES indusync.alertas(id_alerta),   -- NULL si preventivo manual
    tipo_mantenimiento VARCHAR(20) NOT NULL CHECK (tipo_mantenimiento IN ('PREVENTIVO','CORRECTIVO')),
    estado VARCHAR(20) NOT NULL DEFAULT 'ABIERTA' CHECK (estado IN ('ABIERTA','EN_PROGRESO','CERRADA')),
    descripcion_trabajo TEXT NOT NULL,
    tecnico_responsable VARCHAR(100),
    fecha_apertura TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_cierre TIMESTAMP,
    costo DECIMAL(12,2),
    CHECK (fecha_cierre IS NULL OR fecha_cierre >= fecha_apertura)
);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_dispositivo ON indusync.mantenimientos (id_dispositivo, fecha_apertura DESC);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_alerta ON indusync.mantenimientos (id_alerta);

-- AHORA SÍ: alerta CRÍTICA genera OT correctiva automáticamente (ciclo sensor→alerta→OT)
CREATE OR REPLACE FUNCTION indusync.crear_ot_desde_alerta_critica()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.severidad = 'CRITICA' THEN
        INSERT INTO indusync.mantenimientos
            (id_dispositivo, id_alerta, tipo_mantenimiento, estado, descripcion_trabajo, fecha_apertura)
        VALUES
            (NEW.id_dispositivo, NEW.id_alerta, 'CORRECTIVO', 'ABIERTA',
            'Generada automáticamente por alerta: ' || NEW.descripcion, NEW.timestamp_alerta);
    END IF;
    RETURN NEW;
END; $$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_ot_alerta_critica
AFTER INSERT ON indusync.alertas
FOR EACH ROW EXECUTE FUNCTION indusync.crear_ot_desde_alerta_critica();

-- ============================================================================
-- 6. UMBRALES
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.configuracion_umbrales (
    id_config SERIAL PRIMARY KEY,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    tipo_sensor VARCHAR(50) NOT NULL,
    valor_maximo DECIMAL(8,2),
    valor_minimo DECIMAL(8,2),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id_dispositivo, tipo_sensor)
);

-- ============================================================================
-- 7. INVENTARIO INTELIGENTE QR (con trazabilidad a la OT)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.repuestos (
    id_repuesto SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    codigo_qr VARCHAR(50) UNIQUE NOT NULL,
    descripcion TEXT,
    stock_actual INTEGER NOT NULL DEFAULT 0,
    stock_minimo INTEGER NOT NULL DEFAULT 5,
    precio_unitario DECIMAL(12,2),
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa)
);

CREATE TABLE IF NOT EXISTS indusync.movimientos_inventario (
    id_movimiento SERIAL PRIMARY KEY,
    id_repuesto INTEGER REFERENCES indusync.repuestos(id_repuesto),
    id_mantenimiento INTEGER REFERENCES indusync.mantenimientos(id_mantenimiento),
    tipo_movimiento VARCHAR(10) CHECK (tipo_movimiento IN ('ENTRADA','SALIDA')),
    cantidad INTEGER NOT NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    observacion TEXT
);
CREATE INDEX IF NOT EXISTS idx_movimientos_repuesto ON indusync.movimientos_inventario (id_repuesto);
CREATE INDEX IF NOT EXISTS idx_movimientos_mantenimiento ON indusync.movimientos_inventario (id_mantenimiento);

CREATE OR REPLACE FUNCTION indusync.actualizar_stock_repuesto()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.tipo_movimiento = 'SALIDA' THEN
        UPDATE indusync.repuestos SET stock_actual = stock_actual - NEW.cantidad
        WHERE id_repuesto = NEW.id_repuesto;
    ELSE
        UPDATE indusync.repuestos SET stock_actual = stock_actual + NEW.cantidad
        WHERE id_repuesto = NEW.id_repuesto;
    END IF;
    IF (SELECT stock_actual FROM indusync.repuestos WHERE id_repuesto = NEW.id_repuesto) < 0 THEN
        RAISE EXCEPTION 'Stock insuficiente para el repuesto %', NEW.id_repuesto;
    END IF;
    RETURN NEW;
END; $$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_actualizar_stock
AFTER INSERT ON indusync.movimientos_inventario
FOR EACH ROW EXECUTE FUNCTION indusync.actualizar_stock_repuesto();

-- ============================================================================
-- 8. SUSCRIPCIONES Y FACTURACIÓN SaaS
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.suscripciones (
    id_suscripcion SERIAL PRIMARY KEY,
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa),
    plan VARCHAR(20) NOT NULL CHECK (plan IN ('BASICO','PROFESIONAL','CORPORATIVO')),
    max_maquinas INTEGER NOT NULL,
    precio_mensual DECIMAL(12,2) NOT NULL,
    fecha_inicio DATE DEFAULT CURRENT_DATE,
    fecha_renovacion DATE NOT NULL,
    metodo_pago VARCHAR(20),
    estado VARCHAR(20) DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA','VENCIDA','CANCELADA'))
);
CREATE INDEX IF NOT EXISTS idx_suscripciones_empresa ON indusync.suscripciones (id_empresa);

CREATE TABLE IF NOT EXISTS indusync.facturas (
    id_factura SERIAL PRIMARY KEY,
    id_suscripcion INTEGER REFERENCES indusync.suscripciones(id_suscripcion),
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa),
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    monto DECIMAL(12,2) NOT NULL,
    metodo_pago VARCHAR(20),
    estado VARCHAR(20) DEFAULT 'PAGADA' CHECK (estado IN ('PAGADA','PENDIENTE','FALLIDA'))
);
CREATE INDEX IF NOT EXISTS idx_facturas_suscripcion ON indusync.facturas (id_suscripcion);
CREATE INDEX IF NOT EXISTS idx_facturas_empresa ON indusync.facturas (id_empresa);

-- ============================================================================
-- 9. FUNCIONES DE KPIs (MTBF / MTTR / DISPONIBILIDAD reales)
-- ============================================================================
CREATE OR REPLACE FUNCTION indusync.calcular_disponibilidad(
    p_id_dispositivo VARCHAR,
    p_fecha_inicio TIMESTAMPTZ,
    p_fecha_fin   TIMESTAMPTZ
)
RETURNS TABLE(total_horas DECIMAL, horas_falla DECIMAL, disponibilidad DECIMAL) AS $$
DECLARE v_total DECIMAL; v_falla DECIMAL;
BEGIN
    v_total := EXTRACT(EPOCH FROM (p_fecha_fin - p_fecha_inicio)) / 3600;

    SELECT COALESCE(SUM(
        EXTRACT(EPOCH FROM (COALESCE(fecha_cierre, p_fecha_fin) - fecha_apertura)) / 3600
    ), 0)
    INTO v_falla
    FROM indusync.mantenimientos
    WHERE id_dispositivo = p_id_dispositivo
    AND tipo_mantenimiento = 'CORRECTIVO'
    AND fecha_apertura BETWEEN p_fecha_inicio AND p_fecha_fin;

    RETURN QUERY SELECT v_total, v_falla,
        CASE WHEN v_total > 0 THEN (1 - (v_falla / v_total)) * 100 ELSE 100 END;
END; $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION indusync.calcular_mttr(p_id_dispositivo VARCHAR)
RETURNS DECIMAL AS $$
DECLARE v_mttr DECIMAL;
BEGIN
    SELECT AVG(EXTRACT(EPOCH FROM (fecha_cierre - fecha_apertura)) / 3600) INTO v_mttr
    FROM indusync.mantenimientos
    WHERE id_dispositivo = p_id_dispositivo
    AND tipo_mantenimiento = 'CORRECTIVO' AND estado = 'CERRADA';
    RETURN v_mttr;   -- NULL si aún no hay correctivos cerrados (no mostrar como 0)
END; $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION indusync.calcular_mtbf(p_id_dispositivo VARCHAR)
RETURNS DECIMAL AS $$
DECLARE v_mtbf DECIMAL;
BEGIN
    WITH correctivas AS (
        SELECT fecha_apertura,
            LAG(fecha_cierre) OVER (ORDER BY fecha_apertura) AS cierre_anterior
        FROM indusync.mantenimientos
        WHERE id_dispositivo = p_id_dispositivo
        AND tipo_mantenimiento = 'CORRECTIVO' AND estado = 'CERRADA'
    )
    SELECT AVG(EXTRACT(EPOCH FROM (fecha_apertura - cierre_anterior)) / 3600) INTO v_mtbf
    FROM correctivas WHERE cierre_anterior IS NOT NULL;
    RETURN v_mtbf;   -- requiere >= 2 correctivas cerradas; si no, NULL
END; $$ LANGUAGE plpgsql;

-- ============================================================================
-- 10. VISTAS PARA DASHBOARD
-- ============================================================================
CREATE OR REPLACE VIEW indusync.vw_ultima_lectura AS
WITH ultimos AS (
    SELECT DISTINCT ON (id_dispositivo)
        id_dispositivo, timestamp_lectura, presion, temperatura, vibracion,
        alerta, motivo_alerta, nivel_riesgo, porcentaje_riesgo, estado_conexion, historico
    FROM indusync.telemetria
    ORDER BY id_dispositivo, timestamp_lectura DESC
)
SELECT d.nombre_maquina, d.ubicacion_obra, d.estado, u.*
FROM ultimos u JOIN indusync.dispositivos d ON u.id_dispositivo = d.id_dispositivo;

CREATE OR REPLACE VIEW indusync.vw_metricas_dispositivo AS
SELECT id_dispositivo,
    COUNT(*) AS total_lecturas,
    MAX(timestamp_lectura) AS ultima_lectura,
    AVG(temperatura) AS temp_promedio, MAX(temperatura) AS temp_maxima,
    AVG(presion) AS presion_promedio, MAX(presion) AS presion_maxima,
    COUNT(CASE WHEN alerta THEN 1 END) AS alertas_activas,
    COUNT(CASE WHEN historico THEN 1 END) AS lecturas_recuperadas
FROM indusync.telemetria GROUP BY id_dispositivo;

CREATE OR REPLACE VIEW indusync.vw_alertas_pendientes AS
SELECT a.id_alerta, a.timestamp_alerta, a.id_dispositivo, d.nombre_maquina,
    a.tipo_alerta, a.descripcion, a.severidad,
    EXTRACT(EPOCH FROM (NOW() - a.timestamp_alerta)) / 3600 AS horas_en_alerta
FROM indusync.alertas a JOIN indusync.dispositivos d ON a.id_dispositivo = d.id_dispositivo
WHERE a.resuelto = FALSE ORDER BY a.timestamp_alerta DESC;

CREATE OR REPLACE VIEW indusync.vw_mrr AS
SELECT COUNT(*) AS clientes_activos,
    SUM(precio_mensual) AS mrr,
    ROUND(SUM(precio_mensual) / NULLIF(COUNT(*), 0), 2) AS arpu
FROM indusync.suscripciones WHERE estado = 'ACTIVA';

CREATE OR REPLACE VIEW indusync.vw_kpis_mantenimiento AS
SELECT d.id_dispositivo, d.nombre_maquina,
    indusync.calcular_mttr(d.id_dispositivo) AS mttr_horas,
    indusync.calcular_mtbf(d.id_dispositivo) AS mtbf_horas,
    (SELECT disponibilidad FROM indusync.calcular_disponibilidad(
        d.id_dispositivo, NOW() - INTERVAL '90 days', NOW())) AS disponibilidad_90d,
    (SELECT COUNT(*) FROM indusync.mantenimientos m
    WHERE m.id_dispositivo = d.id_dispositivo AND m.estado != 'CERRADA') AS ot_abiertas
FROM indusync.dispositivos d;

-- Anti-sabotaje: máquina ACTIVA sin conexión hace más de 30 minutos
CREATE OR REPLACE VIEW indusync.vw_maquinas_mudas AS
SELECT d.id_dispositivo, d.nombre_maquina, d.ubicacion_obra, d.ultima_conexion,
    ROUND(EXTRACT(EPOCH FROM (NOW() - d.ultima_conexion)) / 60) AS minutos_sin_conexion
FROM indusync.dispositivos d
WHERE d.estado = 'ACTIVO'
AND (d.ultima_conexion IS NULL OR d.ultima_conexion < NOW() - INTERVAL '30 minutes');

-- ============================================================================
-- 11. SEGURIDAD MULTIINQUILINO (RLS) — Ley 1581 / aislamiento por empresa
--     El backend actual (usuario dueño) NO se ve afectado; en producción el
--     backend debe conectarse como indusync_app y ejecutar por sesión:
--        SET app.id_empresa = '1';  SET app.es_admin = 'false';
-- ============================================================================
DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'indusync_app') THEN
        CREATE ROLE indusync_app LOGIN PASSWORD 'IndusyncApp2026';
    END IF;
END $$;

GRANT USAGE ON SCHEMA indusync TO indusync_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA indusync TO indusync_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA indusync TO indusync_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA indusync GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO indusync_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA indusync GRANT USAGE, SELECT ON SEQUENCES TO indusync_app;

ALTER TABLE indusync.empresas      ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.usuarios      ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.dispositivos  ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.repuestos     ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.suscripciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.facturas      ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.especificaciones_maquina ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.telemetria    ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.alertas       ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.mantenimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.configuracion_umbrales ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.movimientos_inventario ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_empresas ON indusync.empresas
USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));
CREATE POLICY tenant_usuarios ON indusync.usuarios
USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));
CREATE POLICY tenant_dispositivos ON indusync.dispositivos
USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));
CREATE POLICY tenant_repuestos ON indusync.repuestos
USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));
CREATE POLICY tenant_suscripciones ON indusync.suscripciones
USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));
CREATE POLICY tenant_facturas ON indusync.facturas
USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));

CREATE POLICY tenant_especificaciones ON indusync.especificaciones_maquina
USING (EXISTS (SELECT 1 FROM indusync.dispositivos d
        WHERE d.id_dispositivo = especificaciones_maquina.id_dispositivo AND indusync.tenant_ok(d.id_empresa)))
WITH CHECK (EXISTS (SELECT 1 FROM indusync.dispositivos d
        WHERE d.id_dispositivo = especificaciones_maquina.id_dispositivo AND indusync.tenant_ok(d.id_empresa)));
CREATE POLICY tenant_telemetria ON indusync.telemetria
USING (EXISTS (SELECT 1 FROM indusync.dispositivos d
        WHERE d.id_dispositivo = telemetria.id_dispositivo AND indusync.tenant_ok(d.id_empresa)))
WITH CHECK (EXISTS (SELECT 1 FROM indusync.dispositivos d
        WHERE d.id_dispositivo = telemetria.id_dispositivo AND indusync.tenant_ok(d.id_empresa)));
CREATE POLICY tenant_alertas ON indusync.alertas
USING (EXISTS (SELECT 1 FROM indusync.dispositivos d
        WHERE d.id_dispositivo = alertas.id_dispositivo AND indusync.tenant_ok(d.id_empresa)))
WITH CHECK (EXISTS (SELECT 1 FROM indusync.dispositivos d
        WHERE d.id_dispositivo = alertas.id_dispositivo AND indusync.tenant_ok(d.id_empresa)));
CREATE POLICY tenant_mantenimientos ON indusync.mantenimientos
USING (EXISTS (SELECT 1 FROM indusync.dispositivos d
        WHERE d.id_dispositivo = mantenimientos.id_dispositivo AND indusync.tenant_ok(d.id_empresa)))
WITH CHECK (EXISTS (SELECT 1 FROM indusync.dispositivos d
        WHERE d.id_dispositivo = mantenimientos.id_dispositivo AND indusync.tenant_ok(d.id_empresa)));
CREATE POLICY tenant_umbrales ON indusync.configuracion_umbrales
USING (EXISTS (SELECT 1 FROM indusync.dispositivos d
        WHERE d.id_dispositivo = configuracion_umbrales.id_dispositivo AND indusync.tenant_ok(d.id_empresa)))
WITH CHECK (EXISTS (SELECT 1 FROM indusync.dispositivos d
        WHERE d.id_dispositivo = configuracion_umbrales.id_dispositivo AND indusync.tenant_ok(d.id_empresa)));
CREATE POLICY tenant_movimientos ON indusync.movimientos_inventario
USING (EXISTS (SELECT 1 FROM indusync.repuestos r
        WHERE r.id_repuesto = movimientos_inventario.id_repuesto AND indusync.tenant_ok(r.id_empresa)))
WITH CHECK (EXISTS (SELECT 1 FROM indusync.repuestos r
        WHERE r.id_repuesto = movimientos_inventario.id_repuesto AND indusync.tenant_ok(r.id_empresa)));

-- ============================================================================
-- 11.1 SECURITY INVOKER EN VISTAS (fix RLS-bypass en dashboard)
--      Sin esto, las vistas se ejecutan con los privilegios del DUEÑO
--      (postgres, que tiene BYPASSRLS por ser superusuario) en vez de los del
--      rol que realmente consulta (indusync_app). Confirmado en producción:
--
--        SELECT c.relname AS vista, r.rolname AS dueño, r.rolbypassrls
--        FROM pg_class c JOIN pg_roles r ON r.oid = c.relowner
--        WHERE c.relkind = 'v' AND c.relnamespace = 'indusync'::regnamespace;
--
--        vista                    | dueño    | bypass_rls
--       --------------------------+----------+-----------
--        vw_mrr                   | postgres | t
--        vw_ultima_lectura        | postgres | t
--        vw_metricas_dispositivo  | postgres | t
--        vw_alertas_pendientes    | postgres | t
--        vw_kpis_mantenimiento    | postgres | t
--        vw_maquinas_mudas        | postgres | t
--
--      Esto hacía que un usuario con app.id_empresa distinto (p. ej. un
--      TECNICO con id_empresa = NULL, sin bypass admin) viera igualmente
--      alertas y KPIs de máquinas de OTRAS empresas al consultar la vista,
--      aunque la tabla base (indusync.alertas) sí filtraba correctamente
--      cuando se consultaba de forma directa.
--
--      security_invoker = true obliga a que la vista se ejecute con los
--      privilegios y el RLS de QUIEN CONSULTA (indusync_app + su
--      app.id_empresa / app.es_admin de sesión), no los del dueño.
--      Requiere PostgreSQL 15+. No destructivo: no borra datos, políticas
--      ni triggers; solo cambia una propiedad de la vista.
-- ============================================================================
ALTER VIEW indusync.vw_ultima_lectura       SET (security_invoker = true);
ALTER VIEW indusync.vw_metricas_dispositivo SET (security_invoker = true);
ALTER VIEW indusync.vw_alertas_pendientes   SET (security_invoker = true);
ALTER VIEW indusync.vw_mrr                  SET (security_invoker = true);
ALTER VIEW indusync.vw_kpis_mantenimiento   SET (security_invoker = true);
ALTER VIEW indusync.vw_maquinas_mudas       SET (security_invoker = true);

-- ============================================================================
-- 12. DATOS DE PRUEBA (los mockups del dashboard)
-- ============================================================================
INSERT INTO indusync.empresas (id_empresa, nombre_empresa, nit, direccion, telefono, email_contacto) VALUES
(1, 'Concretos del Norte SAS', '901234567-1', 'Calle 80 # 45-20, Bogotá', '3001234567', 'contacto@concretosdelnorte.com'),
(2, 'Bombeo Industrial Bogotá', '900876543-2', 'Cra 68 # 22-10, Bogotá', '3007654321', 'contacto@bombeoindustrial.com'),
(3, 'Obras Civiles Fontibón Ltda', '901112223-3', 'Av. Ciudad de Cali # 26-50, Bogotá', '3009998877', 'contacto@obrasfontibon.com')
ON CONFLICT (id_empresa) DO NOTHING;    

INSERT INTO indusync.usuarios (nombre_usuario, email, password_hash, id_rol, id_empresa) VALUES
('Luis Anderson Tique', 'luis@indusync.com.co', '$2b$12$dummyhash', 1, NULL),
('Marcela Duque', 'marcela@concretosdelnorte.com', '$2b$12$dummyhash', 2, 1),
('Camilo Rojas', 'camilo@indusync.com.co', '$2b$12$dummyhash', 3, NULL),
('Pedro Salazar', 'pedro@bombeoindustrial.com', '$2b$10$yHtyS0QZl7AXTfKjs2r.SfFwxXx.CiCezaNNBcATDeGK60xOb6', 2, 2)
ON CONFLICT DO NOTHING;

INSERT INTO indusync.dispositivos (id_dispositivo, nombre_maquina, ubicacion_obra, id_empresa, garantia_hasta, ultima_conexion) VALUES
('ESP32-001', 'Bomba Putzmeister M-360', 'Obra Fontibón - Bogotá', 1, '2027-02-14', NOW() - INTERVAL '5 seconds'),
('ESP32-002', 'Bomba Schwing SP-500', 'Obra Puente Aranda - Bogotá', 2, '2027-04-01', NOW() - INTERVAL '5 seconds'),
('ESP32-003', 'Bomba Cifa K-38', 'Obra Kennedy - Bogotá', 3, '2027-05-20', NOW() - INTERVAL '45 minutes'),
('ESP32-004', 'Bomba Putzmeister M-360', 'Patio Taller - Puente Aranda', 1, '2027-06-10', NOW() - INTERVAL '5 seconds')
ON CONFLICT (id_dispositivo) DO NOTHING;

INSERT INTO indusync.especificaciones_maquina (id_dispositivo, marca, modelo, numero_serie, capacidad_m3h, presion_max_bar, potencia_motor_hp, tipo_energia, fecha_fabricacion) VALUES
('ESP32-001', 'Putzmeister', 'M-360', 'PZ-2021-88231', 90, 250, 150, 'Diésel', '2021-03-01'),
('ESP32-002', 'Schwing', 'SP-500', 'SW-2020-44120', 100, 260, 160, 'Diésel', '2020-11-15'),
('ESP32-003', 'Cifa', 'K-38', 'CF-2022-11005', 80, 230, 140, 'Diésel', '2022-01-20'),
('ESP32-004', 'Putzmeister', 'M-360', 'PZ-2022-90114', 90, 250, 150, 'Diésel', '2022-05-12')
ON CONFLICT (id_dispositivo) DO NOTHING;

INSERT INTO indusync.configuracion_umbrales (id_dispositivo, tipo_sensor, valor_maximo) VALUES
('ESP32-001', 'PRESION', 220), ('ESP32-001', 'TEMPERATURA', 90), ('ESP32-001', 'VIBRACION', 1.5),
('ESP32-002', 'PRESION', 220), ('ESP32-002', 'TEMPERATURA', 90), ('ESP32-002', 'VIBRACION', 1.5),
('ESP32-003', 'PRESION', 220), ('ESP32-003', 'TEMPERATURA', 90), ('ESP32-003', 'VIBRACION', 1.5),
('ESP32-004', 'PRESION', 220), ('ESP32-004', 'TEMPERATURA', 90), ('ESP32-004', 'VIBRACION', 1.5)
ON CONFLICT (id_dispositivo, tipo_sensor) DO NOTHING;

INSERT INTO indusync.repuestos (nombre, codigo_qr, descripcion, stock_actual, stock_minimo, precio_unitario, id_empresa) VALUES
('Kit Sensores ESP32', 'QR-ESP32-001', 'Kit completo de sensores IoT', 10, 3, 730000, 1),
('Sensor MPU6050', 'QR-MPU-001', 'Acelerómetro para vibración', 8, 2, 45000, 1),
('Sensor DS18B20', 'QR-DS18-001', 'Sensor de temperatura industrial', 15, 5, 28000, 1),
('Rodamiento SKF 6205', 'QR-ROD-6205', 'Rodamiento eje principal', 4, 2, 95000, 1)
ON CONFLICT DO NOTHING;

INSERT INTO indusync.suscripciones (id_empresa, plan, max_maquinas, precio_mensual, fecha_renovacion, metodo_pago, estado) VALUES
(1, 'PROFESIONAL', 8, 1300000, CURRENT_DATE + INTERVAL '22 days', 'PSE', 'ACTIVA'),
(2, 'BASICO', 3, 600000, CURRENT_DATE + INTERVAL '4 days', 'Nequi', 'ACTIVA'),
(3, 'CORPORATIVO', 14, 2200000, CURRENT_DATE + INTERVAL '18 days', 'Transferencia', 'ACTIVA')
ON CONFLICT DO NOTHING;

INSERT INTO indusync.facturas (id_suscripcion, id_empresa, fecha, monto, metodo_pago, estado) VALUES
(1, 1, NOW() - INTERVAL '8 days', 1300000, 'PSE', 'PAGADA'),
(2, 2, NOW() - INTERVAL '26 days', 600000, 'Nequi', 'PAGADA'),
(3, 3, NOW() - INTERVAL '12 days', 2200000, 'Transferencia', 'PAGADA'),
(2, 2, NOW() - INTERVAL '2 days', 600000, 'Nequi', 'PENDIENTE')
ON CONFLICT DO NOTHING;

-- Historial de OTs (alimenta MTBF/MTTR reales)
INSERT INTO indusync.mantenimientos (id_dispositivo, tipo_mantenimiento, estado, descripcion_trabajo, tecnico_responsable, fecha_apertura, fecha_cierre, costo) VALUES
('ESP32-001', 'CORRECTIVO', 'CERRADA', 'Vibración fuera de rango en eje principal', 'Camilo Rojas', NOW() - INTERVAL '340 hours', NOW() - INTERVAL '338 hours', 180000),
('ESP32-001', 'PREVENTIVO', 'CERRADA', 'Calibración trimestral de sensores', 'Daniela Peña', NOW() - INTERVAL '300 hours', NOW() - INTERVAL '299 hours', 60000),
('ESP32-001', 'CORRECTIVO', 'CERRADA', 'Temperatura crítica en motor hidráulico', 'Camilo Rojas', NOW() - INTERVAL '120 hours', NOW() - INTERVAL '117 hours', 210000),
('ESP32-002', 'CORRECTIVO', 'EN_PROGRESO', 'Falla intermitente de conexión ESP32', 'Julián Torres', NOW() - INTERVAL '4 hours', NULL, NULL)
ON CONFLICT DO NOTHING;
-- Alertas (la CRÍTICA dispara el trigger y crea su OT correctiva automáticamente)
INSERT INTO indusync.alertas (timestamp_alerta, id_dispositivo, tipo_alerta, valor_lectura, descripcion, severidad, resuelto) VALUES
(NOW() - INTERVAL '55 minutes', 'ESP32-001', 'PRESION', 230, 'Umbral PRESION superado: 230', 'ALTA', TRUE),
(NOW() - INTERVAL '6 minutes', 'ESP32-001', 'PRESION', 230, 'Umbral PRESION superado: 230', 'ALTA', FALSE),
(NOW() - INTERVAL '5 minutes', 'ESP32-001', 'TEMPERATURA', 93, 'Umbral TEMPERATURA superado: 93', 'MEDIA', FALSE),
(NOW() - INTERVAL '10 minutes', 'ESP32-003', 'VIBRACION', 2.5, 'Vibración crítica: 2.5 g en eje principal', 'CRITICA', FALSE)
ON CONFLICT DO NOTHING;

-- Trazabilidad de inventario: la OT 1 consumió un rodamiento (stock 4 -> 3)
INSERT INTO indusync.movimientos_inventario (id_repuesto, id_mantenimiento, tipo_movimiento, cantidad, observacion) VALUES
(4, 1, 'SALIDA', 1, 'Reemplazo de rodamiento en OT #1 (vibración fuera de rango)')
ON CONFLICT DO NOTHING;

-- Telemetría de ejemplo (una lectura "hist" = recuperada del buffer offline)
INSERT INTO indusync.telemetria (timestamp_lectura, id_dispositivo, payload_raw) VALUES
(NOW() - INTERVAL '40 minutes', 'ESP32-003',
'{"presion": 205, "corriente": 11.2, "temperatura": 93, "vibracion": 1.2, "alerta": false, "motivo": null, "nivel_riesgo": "MEDIO", "porcentaje_riesgo": 24, "hist": true}'),
(NOW() - INTERVAL '2 minutes', 'ESP32-001',
'{"presion": 230, "corriente": 14.8, "temperatura": 95, "vibracion": 2.5, "alerta": true, "motivo": "Umbral PRESION superado", "nivel_riesgo": "ALTO", "porcentaje_riesgo": 78.5, "hist": false}'),
(NOW() - INTERVAL '1 minute', 'ESP32-002',
'{"presion": 180, "corriente": 10.1, "temperatura": 78, "vibracion": 0.9, "alerta": false, "motivo": null, "nivel_riesgo": "BAJO", "porcentaje_riesgo": 11, "hist": false}')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- ALTERA LA TABLA 
-- ============================================================================

ALTER TABLE indusync.empresas                ENABLE ROW LEVEL SECURITY;
ALTER TABLE indusync.empresas                FORCE  ROW LEVEL SECURITY;
ALTER TABLE indusync.usuarios                FORCE  ROW LEVEL SECURITY;
ALTER TABLE indusync.dispositivos            FORCE  ROW LEVEL SECURITY;
ALTER TABLE indusync.repuestos               FORCE  ROW LEVEL SECURITY;
ALTER TABLE indusync.suscripciones           FORCE  ROW LEVEL SECURITY;
ALTER TABLE indusync.facturas                FORCE  ROW LEVEL SECURITY;
ALTER TABLE indusync.especificaciones_maquina FORCE ROW LEVEL SECURITY;
ALTER TABLE indusync.telemetria              FORCE  ROW LEVEL SECURITY;
ALTER TABLE indusync.alertas                 FORCE  ROW LEVEL SECURITY;
ALTER TABLE indusync.mantenimientos          FORCE  ROW LEVEL SECURITY;
ALTER TABLE indusync.configuracion_umbrales  FORCE  ROW LEVEL SECURITY;
ALTER TABLE indusync.movimientos_inventario  FORCE  ROW LEVEL SECURITY;



-- ============================================================================
-- 13. DOCUMENTACIÓN
-- ============================================================================
COMMENT ON TABLE indusync.telemetria IS 'Datos IoT 10 Hz particionados por mes; historico=true = buffer offline';
COMMENT ON TABLE indusync.mantenimientos IS 'OTs con ciclo apertura→cierre; fuente real de MTBF/MTTR';
COMMENT ON FUNCTION indusync.tenant_ok IS 'Evalúa aislamiento por empresa para políticas RLS';
COMMENT ON FUNCTION indusync.depurar_particiones_antiguas IS 'Retención: llamar mensualmente (cron) con meses a conservar';
COMMENT ON TRIGGER trigger_ot_alerta_critica ON indusync.alertas IS 'Alerta CRÍTICA => OT correctiva automática';

-- ============================================================================
-- 14. VERIFICACIÓN
-- ============================================================================
SELECT '✅ INDUSYNC CONNECT v3.1 instalado correctamente (fix security_invoker aplicado)' AS resultado;
SELECT COUNT(*) AS tablas FROM pg_tables WHERE schemaname = 'indusync';
SELECT COUNT(*) AS particiones_telemetria
FROM pg_inherits WHERE inhparent = 'indusync.telemetria'::regclass;
SELECT c.relname AS tabla_con_rls
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'indusync' AND c.relrowsecurity ORDER BY 1;
-- Verificación específica del fix v3.1: todas deben salir en 't' (security_invoker activo)
SELECT c.relname AS vista,
    COALESCE((SELECT option_value FROM pg_options_to_table(c.reloptions)
                WHERE option_name = 'security_invoker'), 'false') AS security_invoker
FROM pg_class c
WHERE c.relkind = 'v' AND c.relnamespace = 'indusync'::regnamespace
ORDER BY 1;
SELECT * FROM indusync.vw_kpis_mantenimiento;
SELECT * FROM indusync.vw_maquinas_mudas;
SELECT * FROM indusync.vw_mrr;
SELECT id_mantenimiento, id_alerta, tipo_mantenimiento, estado
FROM indusync.mantenimientos WHERE descripcion_trabajo LIKE 'Generada automáticamente%';
