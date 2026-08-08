-- ============================================================================
-- ESQUEMA PRINCIPAL
-- ============================================================================
CREATE SCHEMA IF NOT EXISTS indusync;

-- ============================================================================
-- 1. GESTIÓN DE ORGANIZACIONES Y USUARIOS
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.empresas (
    id_empresa SERIAL PRIMARY KEY,
    nombre_empresa VARCHAR(100) NOT NULL,
    nit VARCHAR(20) UNIQUE,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS indusync.usuarios (
    id_usuario SERIAL PRIMARY KEY,
    nombre_usuario VARCHAR(50) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(20) DEFAULT 'CLIENTE', -- 'ADMIN', 'TECNICO', 'CLIENTE'
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa)
);

-- ============================================================================
-- 2. GESTIÓN DE DISPOSITIVOS (HARDWARE IoT)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.dispositivos (
    id_dispositivo VARCHAR(50) PRIMARY KEY,
    nombre_maquina VARCHAR(100) NOT NULL,
    ubicacion_obra VARCHAR(150),
    estado VARCHAR(20) DEFAULT 'ACTIVO',
    id_empresa INTEGER REFERENCES indusync.empresas(id_empresa),
    fecha_instalacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 3. TELEMETRÍA (TABLA PARTICIONADA - NÚCLEO DEL PROYECTO)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.telemetria (
    id_telemetria SERIAL,
    timestamp_lectura TIMESTAMP NOT NULL,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    datos_sensores JSONB NOT NULL,
    rms_vibracion DECIMAL(8,4),
    media_vibracion DECIMAL(8,4),
    temperatura_max DECIMAL(6,2),
    maxima_del_ciclo DECIMAL(6,2),
    presion_max DECIMAL(8,2),
    del_ciclo DECIMAL(8,2),
    corriente_avg DECIMAL(8,2),
    promedio DECIMAL(8,2),
    estado_conexion VARCHAR(20) DEFAULT 'EN_LINEA',
    PRIMARY KEY (id_telemetria, timestamp_lectura)
) PARTITION BY RANGE (timestamp_lectura);

-- ============================================================================
-- 4. ALERTA Y MANTENIMIENTO
-- ============================================================================
CREATE TABLE IF NOT EXISTS indusync.alertas (
    id_alerta SERIAL PRIMARY KEY,
    timestamp_alerta TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    tipo_alerta VARCHAR(50) NOT NULL,
    descripcion TEXT,
    severidad VARCHAR(20) DEFAULT 'MEDIA',
    resuelto BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS indusync.mantenimientos (
    id_mantenimiento SERIAL PRIMARY KEY,
    id_dispositivo VARCHAR(50) REFERENCES indusync.dispositivos(id_dispositivo),
    fecha_realizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    descripcion_trabajo TEXT,
    tecnico_responsable VARCHAR(100)
);

-- ============================================================================
-- 5. CONFIGURACIÓN DINÁMICA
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
-- COMENTARIOS PARA DOCUMENTACIÓN
-- ============================================================================
COMMENT ON TABLE indusync.telemetria IS 'Tabla particionada para datos IoT masivos';
COMMENT ON TABLE indusync.dispositivos IS 'Motobombas registradas en el sistema';
COMMENT ON TABLE indusync.alertas IS 'Historial de eventos críticos y mantenimiento preventivo';