-- ============================================================================
-- INDUSYNC CONNECT - ESQUEMA DE BASE DE DATOS (init.sql)
-- SOLUCIONES INDUSYNC S.A.S.
-- Autor: Luis Anderson Tique Pinto - Ficha 2977389
-- SENA - Análisis y Desarrollo de Software (2026)
-- Se monta automático vía docker-compose:
--   ./db/init.sql -> /docker-entrypoint-initdb.d/init.sql
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS indusync;

-- ============================================================================
-- 1. ORGANIZACIONES, ROLES Y USUARIOS (Multiempresa SaaS - Sección 2.5)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.empresas (
    id_empresa SERIAL PRIMARY KEY,
    nombre_empresa VARCHAR(100) NOT NULL,
    nit VARCHAR(20) UNIQUE,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Catálogo único de roles (evita texto libre y duplicidad de fuentes)
CREATE TABLE IF NOT EXISTS indusync.roles (
    id_rol SERIAL PRIMARY KEY,
    nombre_rol VARCHAR(30) UNIQUE NOT NULL,
    descripcion TEXT
);

INSERT INTO indusync.roles (nombre_rol, descripcion) VALUES
('SUPER_ADMIN',   'Control total del sistema'),
('ADMIN_EMPRESA', 'Administra su empresa y usuarios'),
('TECNICO',       'Acceso a mantenimiento y sensores'),
('OPERADOR',      'Solo visualización de dashboard'),
('CLIENTE',       'Acceso limitado a sus máquinas')
ON CONFLICT (nombre_rol) DO NOTHING;

CREATE TABLE IF NOT EXISTS indusync.usuarios (
    id_usuario SERIAL PRIMARY KEY,
    nombre_usuario VARCHAR(50) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    id_rol INTEGER REFERENCES indusync.roles(id_rol), -- El rol lo asigna el backend al registrar
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa)
);

-- ============================================================================
-- 2. DISPOSITIVOS (HARDWARE IoT - Ficha Técnica N°1)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.dispositivos (
    id_dispositivo VARCHAR(50) PRIMARY KEY,  -- MAC del ESP32
    nombre_maquina VARCHAR(100) NOT NULL,    -- Ej: Bomba Putzmeister M-360
    ubicacion_obra VARCHAR(150),
    estado VARCHAR(20) DEFAULT 'ACTIVO',     -- ACTIVO / INACTIVO / MANTENIMIENTO
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa),
    fecha_instalacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 3. TELEMETRÍA (TABLA PARTICIONADA - NÚCLEO DEL PROYECTO, Sección 3.8)
--    Recibe los paquetes JSON del ESP32 a 10 Hz vía MQTT
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.telemetria (
    id_telemetria SERIAL,
    timestamp_lectura TIMESTAMP NOT NULL,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    datos_sensores JSONB NOT NULL,             -- Paquete JSON crudo del ESP32
    rms_vibracion DECIMAL(8,4),                -- MPU6050 (umbral 1.5 g)
    media_vibracion DECIMAL(8,4),
    temperatura_max DECIMAL(6,2),              -- DS18B20 (umbral 90 °C)
    presion_max DECIMAL(8,2),                  -- 4-20 mA (umbral 220 Bar)
    corriente_avg DECIMAL(8,2),                -- SCT-013
    estado_conexion VARCHAR(20) DEFAULT 'EN_LINEA', -- EN_LINEA / SYNC_OFFLINE
    PRIMARY KEY (id_telemetria, timestamp_lectura)
) PARTITION BY RANGE (timestamp_lectura);

-- Particiones mensuales + DEFAULT (sin esto, los INSERT fallarían)
CREATE TABLE IF NOT EXISTS indusync.telemetria_2026_08 PARTITION OF indusync.telemetria
    FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE IF NOT EXISTS indusync.telemetria_2026_09 PARTITION OF indusync.telemetria
    FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE IF NOT EXISTS indusync.telemetria_default PARTITION OF indusync.telemetria DEFAULT;

-- Índices para que los KPIs del Dashboard respondan en segundos
CREATE INDEX IF NOT EXISTS idx_telemetria_disp_time
    ON indusync.telemetria (id_dispositivo, timestamp_lectura DESC);
CREATE INDEX IF NOT EXISTS idx_telemetria_datos
    ON indusync.telemetria USING GIN (datos_sensores);

-- ============================================================================
-- 4. ALERTAS Y MANTENIMIENTO (alimentan MTBF y MTTR del Dashboard)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.alertas (
    id_alerta SERIAL PRIMARY KEY,
    timestamp_alerta TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    timestamp_resolucion TIMESTAMP,            -- Requerido para calcular MTTR
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    tipo_alerta VARCHAR(50) NOT NULL,          -- VIBRACION / TEMPERATURA / PRESION / PREDICTIVA
    descripcion TEXT,
    severidad VARCHAR(20) DEFAULT 'MEDIA',     -- BAJA / MEDIA / CRITICA
    resuelto BOOLEAN DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_alertas_pendientes
    ON indusync.alertas (id_dispositivo) WHERE resuelto = FALSE;

CREATE TABLE IF NOT EXISTS indusync.mantenimientos (
    id_mantenimiento SERIAL PRIMARY KEY,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    id_alerta INTEGER REFERENCES indusync.alertas(id_alerta), -- Trazabilidad del correctivo
    tipo_mantenimiento VARCHAR(20) DEFAULT 'PREVENTIVO',      -- PREVENTIVO / CORRECTIVO
    fecha_realizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    descripcion_trabajo TEXT,
    tecnico_responsable VARCHAR(100)
);

-- ============================================================================
-- 5. UMBRALES CONFIGURABLES (Ficha Técnica N°1)
--    Presión > 220 Bar / Temperatura > 90 °C / Vibración > 1.5 g
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.configuracion_umbrales (
    id_config SERIAL PRIMARY KEY,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    tipo_sensor VARCHAR(50),
    valor_maximo DECIMAL(8,2),
    valor_minimo DECIMAL(8,2),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 6. INVENTARIOS INTELIGENTES CON QR (Objetivo Específico N°2)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.repuestos (
    id_repuesto SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    codigo_qr VARCHAR(50) UNIQUE NOT NULL,
    stock_actual INTEGER NOT NULL DEFAULT 0,
    stock_minimo INTEGER NOT NULL DEFAULT 5,   -- Dispara alerta de stock mínimo
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa)
);

CREATE TABLE IF NOT EXISTS indusync.movimientos_inventario (
    id_movimiento SERIAL PRIMARY KEY,
    id_repuesto INTEGER REFERENCES indusync.repuestos(id_repuesto),
    tipo_movimiento VARCHAR(10) CHECK (tipo_movimiento IN ('ENTRADA','SALIDA')),
    cantidad INTEGER NOT NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 7. SUSCRIPCIONES SaaS (fuente de ingresos recurrente del Canvas)
--    Básico (3 máq.) / Profesional (8 máq.) / Corporativo (14 máq.)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.suscripciones (
    id_suscripcion SERIAL PRIMARY KEY,
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa),
    plan VARCHAR(20) CHECK (plan IN ('BASICO','PROFESIONAL','CORPORATIVO')),
    max_maquinas INTEGER NOT NULL,
    fecha_inicio DATE DEFAULT CURRENT_DATE,
    fecha_fin DATE,
    estado VARCHAR(20) DEFAULT 'ACTIVA'
);

CREATE INDEX IF NOT EXISTS idx_dispositivos_empresa ON indusync.dispositivos (id_empresa);
CREATE INDEX IF NOT EXISTS idx_usuarios_empresa ON indusync.usuarios (id_empresa);

-- ============================================================================
-- 8. DATOS SEMILLA (DEMO PARA SUSTENTACIÓN)
-- ============================================================================
INSERT INTO indusync.empresas (id_empresa, nombre_empresa, nit) VALUES
(1, 'Concretos Bogotá Ltda.', '901234567-1')
ON CONFLICT (id_empresa) DO NOTHING;

INSERT INTO indusync.usuarios (id_usuario, nombre_usuario, email, password_hash, id_rol, id_empresa) VALUES
(1, 'admin', 'admin@indusync.com.co', 'reemplazar_con_hash_bcrypt', 1, 1)
ON CONFLICT (id_usuario) DO NOTHING;

INSERT INTO indusync.dispositivos (id_dispositivo, nombre_maquina, ubicacion_obra, id_empresa) VALUES
('ESP32-001', 'Bomba Putzmeister M-360', 'Obra Fontibón', 1)
ON CONFLICT (id_dispositivo) DO NOTHING;

INSERT INTO indusync.configuracion_umbrales (id_dispositivo, tipo_sensor, valor_maximo) VALUES
('ESP32-001', 'PRESION', 220),
('ESP32-001', 'TEMPERATURA', 90),
('ESP32-001', 'VIBRACION', 1.5);

-- ============================================================================
-- 9. COMENTARIOS PARA DOCUMENTACIÓN (Política de documentación exhaustiva)
-- ============================================================================
COMMENT ON TABLE indusync.telemetria IS 'Tabla particionada para datos IoT masivos (10 Hz)';
COMMENT ON TABLE indusync.dispositivos IS 'Motobombas de concreto registradas en el sistema';
COMMENT ON TABLE indusync.alertas IS 'Historial de eventos críticos; alimenta MTBF y MTTR';
COMMENT ON TABLE indusync.repuestos IS 'Inventario inteligente con QR y alertas de stock mínimo';
COMMENT ON TABLE indusync.suscripciones IS 'Planes SaaS: Básico, Profesional y Corporativo';