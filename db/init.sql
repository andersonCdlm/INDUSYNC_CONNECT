-- ============================================================================
-- INDUSYNC CONNECT - ESQUEMA DE BASE DE DATOS (init.sql)
-- SOLUCIONES INDUSYNC S.A.S.
-- ============================================================================

-- Crear esquema principal
CREATE SCHEMA IF NOT EXISTS indusync;

-- Extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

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
('SUPER_ADMIN', 'Control total del sistema'),
('ADMIN_EMPRESA', 'Administra su empresa y usuarios'),
('TECNICO', 'Acceso a mantenimiento y sensores'),
('OPERADOR', 'Solo visualización de dashboard'),
('CLIENTE', 'Acceso limitado a sus máquinas')
ON CONFLICT (nombre_rol) DO NOTHING;

CREATE TABLE IF NOT EXISTS indusync.usuarios (
    id_usuario SERIAL PRIMARY KEY,
    nombre_usuario VARCHAR(50) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    id_rol INTEGER REFERENCES indusync.roles(id_rol),
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso TIMESTAMP,
    activo BOOLEAN DEFAULT TRUE
);

-- ============================================================================
-- 2. DISPOSITIVOS (HARDWARE IoT - ESP32)
-- ============================================================================

CREATE TABLE IF NOT EXISTS indusync.dispositivos (
    id_dispositivo VARCHAR(50) PRIMARY KEY,  -- MAC del ESP32
    nombre_maquina VARCHAR(100) NOT NULL,
    ubicacion_obra VARCHAR(150),
    modelo VARCHAR(50),
    estado VARCHAR(20) DEFAULT 'ACTIVO',  -- ACTIVO / INACTIVO / MANTENIMIENTO
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa),
    fecha_instalacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultima_conexion TIMESTAMP,
    firmware_version VARCHAR(20) DEFAULT '1.0.0'
);

-- ============================================================================
-- 3. TELEMETRÍA (TABLA PARTICIONADA - DATOS EN TIEMPO REAL)
-- ============================================================================

CREATE TABLE IF NOT EXISTS indusync.telemetria (
    id_telemetria BIGSERIAL,
    timestamp_lectura TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_dispositivo VARCHAR(50) NOT NULL REFERENCES indusync.dispositivos(id_dispositivo),
    
    -- Payload crudo del ESP32 (para auditoría)
    payload_raw JSONB NOT NULL,
    
    -- Campos extraídos para consultas rápidas
    presion DECIMAL(8,2),
    corriente DECIMAL(8,2),
    temperatura DECIMAL(6,2),
    vibracion DECIMAL(8,4),
    alerta BOOLEAN DEFAULT FALSE,
    motivo_alerta VARCHAR(100),
    
    -- Métricas MTBF/MTTR
    mtbf_hrs DECIMAL(10,2),
    mttr_hrs DECIMAL(10,2),
    disponibilidad DECIMAL(5,2),
    nivel_riesgo VARCHAR(20),
    porcentaje_riesgo DECIMAL(5,1),
    fallas_totales INTEGER DEFAULT 0,
    
    estado_conexion VARCHAR(20) DEFAULT 'EN_LINEA',
    
    PRIMARY KEY (id_telemetria, timestamp_lectura)
) PARTITION BY RANGE (timestamp_lectura);

-- ============================================================================
-- FUNCIÓN TRIGGER: Extrae automáticamente los campos del JSON
-- ============================================================================

CREATE OR REPLACE FUNCTION indusync.extraer_campos_telemetria()
RETURNS TRIGGER AS $$
BEGIN
    NEW.presion := (NEW.payload_raw->>'presion')::DECIMAL;
    NEW.corriente := (NEW.payload_raw->>'corriente')::DECIMAL;
    NEW.temperatura := (NEW.payload_raw->>'temperatura')::DECIMAL;
    NEW.vibracion := (NEW.payload_raw->>'vibracion')::DECIMAL;
    NEW.alerta := (NEW.payload_raw->>'alerta')::BOOLEAN;
    NEW.motivo_alerta := NEW.payload_raw->>'motivo';
    NEW.mtbf_hrs := (NEW.payload_raw->>'mtbf_hrs')::DECIMAL;
    NEW.mttr_hrs := (NEW.payload_raw->>'mttr_hrs')::DECIMAL;
    NEW.disponibilidad := (NEW.payload_raw->>'disponibilidad')::DECIMAL;
    NEW.nivel_riesgo := NEW.payload_raw->>'nivel_riesgo';
    NEW.porcentaje_riesgo := (NEW.payload_raw->>'porcentaje_riesgo')::DECIMAL;
    NEW.fallas_totales := (NEW.payload_raw->>'fallas_totales')::INTEGER;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_extraer_telemetria
BEFORE INSERT ON indusync.telemetria
FOR EACH ROW
EXECUTE FUNCTION indusync.extraer_campos_telemetria();

-- ============================================================================
-- PARTICIONES MENSUALES
-- ============================================================================

DO $$
DECLARE
    v_date DATE;
    v_month TEXT;
    v_next_month TEXT;
BEGIN
    FOR i IN 0..12 LOOP
        v_date := DATE '2026-08-01' + (i || ' months')::INTERVAL;
        v_month := TO_CHAR(v_date, 'YYYY_MM');
        v_next_month := TO_CHAR(v_date + INTERVAL '1 month', 'YYYY_MM');
        
        EXECUTE format('
            CREATE TABLE IF NOT EXISTS indusync.telemetria_%s 
            PARTITION OF indusync.telemetria
            FOR VALUES FROM (%L) TO (%L)
        ', v_month, v_date, v_date + INTERVAL '1 month');
    END LOOP;
END $$;

-- Partición por defecto (captura datos fuera de rango)
CREATE TABLE IF NOT EXISTS indusync.telemetria_default 
PARTITION OF indusync.telemetria DEFAULT;

-- Índices para rendimiento
CREATE INDEX IF NOT EXISTS idx_telemetria_dispositivo_time 
    ON indusync.telemetria (id_dispositivo, timestamp_lectura DESC);
CREATE INDEX IF NOT EXISTS idx_telemetria_payload 
    ON indusync.telemetria USING GIN (payload_raw);

-- ============================================================================
-- 4. ALERTAS Y MANTENIMIENTO (MTBF/MTTR)
-- ============================================================================

CREATE TABLE IF NOT EXISTS indusync.alertas (
    id_alerta SERIAL PRIMARY KEY,
    timestamp_alerta TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    timestamp_resolucion TIMESTAMP,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    tipo_alerta VARCHAR(50) NOT NULL,
    descripcion TEXT,
    severidad VARCHAR(20) DEFAULT 'MEDIA',
    resuelto BOOLEAN DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_alertas_pendientes 
    ON indusync.alertas (id_dispositivo) WHERE resuelto = FALSE;

CREATE TABLE IF NOT EXISTS indusync.mantenimientos (
    id_mantenimiento SERIAL PRIMARY KEY,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    id_alerta INTEGER REFERENCES indusync.alertas(id_alerta),
    tipo_mantenimiento VARCHAR(20) DEFAULT 'PREVENTIVO',
    fecha_realizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    descripcion_trabajo TEXT,
    tecnico_responsable VARCHAR(100),
    costo DECIMAL(12,2)
);

-- ============================================================================
-- 5. CONFIGURACIÓN DE UMBRALES
-- ============================================================================

CREATE TABLE IF NOT EXISTS indusync.configuracion_umbrales (
    id_config SERIAL PRIMARY KEY,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    tipo_sensor VARCHAR(50),
    valor_maximo DECIMAL(8,2),
    valor_minimo DECIMAL(8,2),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO indusync.configuracion_umbrales (id_dispositivo, tipo_sensor, valor_maximo) VALUES
('ESP32-001', 'PRESION', 220),
('ESP32-001', 'TEMPERATURA', 90),
('ESP32-001', 'VIBRACION', 1.5);

-- ============================================================================
-- 6. INVENTARIOS INTELIGENTES CON QR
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
    tipo_movimiento VARCHAR(10) CHECK (tipo_movimiento IN ('ENTRADA','SALIDA')),
    cantidad INTEGER NOT NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    observacion TEXT
);

-- ============================================================================
-- 7. SUSCRIPCIONES SaaS
-- ============================================================================

CREATE TABLE IF NOT EXISTS indusync.suscripciones (
    id_suscripcion SERIAL PRIMARY KEY,
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa),
    plan VARCHAR(20) CHECK (plan IN ('BASICO','PROFESIONAL','CORPORATIVO')),
    max_maquinas INTEGER NOT NULL,
    precio_mensual DECIMAL(12,2),
    fecha_inicio DATE DEFAULT CURRENT_DATE,
    fecha_fin DATE,
    estado VARCHAR(20) DEFAULT 'ACTIVA'
);

-- ============================================================================
-- 8. VISTAS PARA DASHBOARD
-- ============================================================================

-- Vista: Última lectura por dispositivo
CREATE OR REPLACE VIEW indusync.vw_ultima_lectura AS
WITH ultimos AS (
    SELECT DISTINCT ON (id_dispositivo)
        id_dispositivo,
        timestamp_lectura,
        presion,
        temperatura,
        vibracion,
        alerta,
        motivo_alerta,
        nivel_riesgo,
        porcentaje_riesgo,
        disponibilidad,
        mtbf_hrs,
        mttr_hrs
    FROM indusync.telemetria
    ORDER BY id_dispositivo, timestamp_lectura DESC
)
SELECT 
    d.nombre_maquina,
    d.ubicacion_obra,
    d.estado,
    u.*
FROM ultimos u
JOIN indusync.dispositivos d ON u.id_dispositivo = d.id_dispositivo;

-- Vista: Métricas agregadas por dispositivo
CREATE OR REPLACE VIEW indusync.vw_metricas_dispositivo AS
SELECT 
    id_dispositivo,
    COUNT(*) AS total_lecturas,
    MAX(timestamp_lectura) AS ultima_lectura,
    AVG(temperatura) AS temp_promedio,
    MAX(temperatura) AS temp_maxima,
    AVG(presion) AS presion_promedio,
    MAX(presion) AS presion_maxima,
    AVG(vibracion) AS vibracion_promedio,
    MAX(vibracion) AS vibracion_maxima,
    COUNT(CASE WHEN alerta = TRUE THEN 1 END) AS alertas_activas
FROM indusync.telemetria
GROUP BY id_dispositivo;

-- Vista: Resumen de alertas pendientes
CREATE OR REPLACE VIEW indusync.vw_alertas_pendientes AS
SELECT 
    a.id_alerta,
    a.timestamp_alerta,
    a.id_dispositivo,
    d.nombre_maquina,
    a.tipo_alerta,
    a.descripcion,
    a.severidad,
    EXTRACT(EPOCH FROM (NOW() - a.timestamp_alerta)) / 3600 AS horas_en_alerta
FROM indusync.alertas a
JOIN indusync.dispositivos d ON a.id_dispositivo = d.id_dispositivo
WHERE a.resuelto = FALSE
ORDER BY a.timestamp_alerta DESC;

-- ============================================================================
-- 9. FUNCIONES ÚTILES
-- ============================================================================

-- Función: Calcular disponibilidad real
CREATE OR REPLACE FUNCTION indusync.calcular_disponibilidad(
    p_id_dispositivo VARCHAR,
    p_fecha_inicio DATE,
    p_fecha_fin DATE
)
RETURNS TABLE(
    total_horas DECIMAL(10,2),
    horas_falla DECIMAL(10,2),
    disponibilidad DECIMAL(5,2)
) AS $$
DECLARE
    v_total_horas DECIMAL(10,2);
    v_horas_falla DECIMAL(10,2);
BEGIN
    v_total_horas := EXTRACT(EPOCH FROM (p_fecha_fin - p_fecha_inicio)) / 3600;
    
    SELECT COALESCE(SUM(
        EXTRACT(EPOCH FROM (
            COALESCE(timestamp_resolucion, p_fecha_fin) - timestamp_alerta
        )) / 3600
    ), 0)
    INTO v_horas_falla
    FROM indusync.alertas
    WHERE id_dispositivo = p_id_dispositivo
    AND timestamp_alerta BETWEEN p_fecha_inicio AND p_fecha_fin
    AND resuelto = TRUE;
    
    RETURN QUERY SELECT 
        v_total_horas,
        v_horas_falla,
        CASE 
            WHEN v_total_horas > 0 THEN (1 - (v_horas_falla / v_total_horas)) * 100
            ELSE 100
        END;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 10. DATOS DE PRUEBA (DEMO)
-- ============================================================================

INSERT INTO indusync.empresas (id_empresa, nombre_empresa, nit, direccion, telefono, email_contacto) VALUES
(1, 'Concretos Bogotá Ltda.', '901234567-1', 'Calle 80 # 45-20, Bogotá', '3001234567', 'info@concretosbogota.com')
ON CONFLICT (id_empresa) DO NOTHING;

INSERT INTO indusync.usuarios (id_usuario, nombre_usuario, email, password_hash, id_rol, id_empresa) VALUES
(1, 'admin', 'admin@indusync.com.co', '$2b$12$dummyhash', 1, 1)
ON CONFLICT (id_usuario) DO NOTHING;

INSERT INTO indusync.dispositivos (id_dispositivo, nombre_maquina, ubicacion_obra, modelo, id_empresa) VALUES
('ESP32-001', 'Bomba Putzmeister M-360', 'Obra Fontibón - Bogotá', 'Putzmeister M-360', 1),
('ESP32-002', 'Bomba Schwing S-36', 'Obra Kennedy - Bogotá', 'Schwing S-36', 1),
('ESP32-003', 'Compresor Industrial C-100', 'Obra Puente Aranda - Bogotá', 'Atlas Copco C-100', 1)
ON CONFLICT (id_dispositivo) DO NOTHING;

INSERT INTO indusync.configuracion_umbrales (id_dispositivo, tipo_sensor, valor_maximo) VALUES
('ESP32-001', 'PRESION', 220),
('ESP32-001', 'TEMPERATURA', 90),
('ESP32-001', 'VIBRACION', 1.5)
ON CONFLICT DO NOTHING;

INSERT INTO indusync.repuestos (nombre, codigo_qr, descripcion, stock_actual, stock_minimo, id_empresa) VALUES
('Kit Sensores ESP32', 'QR-ESP32-001', 'Kit completo de sensores IoT', 10, 3, 1),
('Sensor MPU6050', 'QR-MPU-001', 'Acelerómetro para vibración', 8, 2, 1),
('Sensor DS18B20', 'QR-DS18-001', 'Sensor de temperatura industrial', 15, 5, 1)
ON CONFLICT DO NOTHING;

INSERT INTO indusync.suscripciones (id_empresa, plan, max_maquinas, precio_mensual, fecha_inicio, estado) VALUES
(1, 'PROFESIONAL', 8, 1300000, CURRENT_DATE, 'ACTIVA')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 11. COMENTARIOS DE DOCUMENTACIÓN
-- ============================================================================

COMMENT ON TABLE indusync.telemetria IS 'Tabla particionada para datos IoT en tiempo real (10 Hz)';
COMMENT ON TABLE indusync.dispositivos IS 'Motobombas de concreto y equipos industriales registrados';
COMMENT ON TABLE indusync.alertas IS 'Historial de eventos críticos; alimenta MTBF y MTTR';
COMMENT ON TABLE indusync.repuestos IS 'Inventario inteligente con QR y alertas de stock mínimo';
COMMENT ON TABLE indusync.suscripciones IS 'Planes SaaS: Básico (3), Profesional (8), Corporativo (14) máquinas';

-- ============================================================================
-- 12. CONSULTAS DE PRUEBA (Verificar instalación)
-- ============================================================================

SELECT '✅ Base de datos INDUSYNC CONNECT instalada correctamente' AS resultado;
SELECT '📊 Tablas creadas:' AS info;
SELECT tablename FROM pg_tables WHERE schemaname = 'indusync' ORDER BY tablename;