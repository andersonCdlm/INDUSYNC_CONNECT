--
-- PostgreSQL database dump
--

\restrict ZAxjZVZSyceNg0cL44WbZZeQ1s9b3ZelfavFxUFc2feUHjafOm3iGveGMJauR92

-- Dumped from database version 15.19 (Debian 15.19-1.pgdg13+2)
-- Dumped by pg_dump version 15.19 (Debian 15.19-1.pgdg13+2)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: indusync; Type: SCHEMA; Schema: -; Owner: postgres
--

CREATE SCHEMA indusync;


ALTER SCHEMA indusync OWNER TO postgres;

--
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;


--
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';


--
-- Name: actualizar_stock_repuesto(); Type: FUNCTION; Schema: indusync; Owner: postgres
--

CREATE FUNCTION indusync.actualizar_stock_repuesto() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
END; $$;


ALTER FUNCTION indusync.actualizar_stock_repuesto() OWNER TO postgres;

--
-- Name: calcular_disponibilidad(character varying, timestamp with time zone, timestamp with time zone); Type: FUNCTION; Schema: indusync; Owner: postgres
--

CREATE FUNCTION indusync.calcular_disponibilidad(p_id_dispositivo character varying, p_fecha_inicio timestamp with time zone, p_fecha_fin timestamp with time zone) RETURNS TABLE(total_horas numeric, horas_falla numeric, disponibilidad numeric)
    LANGUAGE plpgsql
    AS $$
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
END; $$;


ALTER FUNCTION indusync.calcular_disponibilidad(p_id_dispositivo character varying, p_fecha_inicio timestamp with time zone, p_fecha_fin timestamp with time zone) OWNER TO postgres;

--
-- Name: calcular_mtbf(character varying); Type: FUNCTION; Schema: indusync; Owner: postgres
--

CREATE FUNCTION indusync.calcular_mtbf(p_id_dispositivo character varying) RETURNS numeric
    LANGUAGE plpgsql
    AS $$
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
END; $$;


ALTER FUNCTION indusync.calcular_mtbf(p_id_dispositivo character varying) OWNER TO postgres;

--
-- Name: calcular_mttr(character varying); Type: FUNCTION; Schema: indusync; Owner: postgres
--

CREATE FUNCTION indusync.calcular_mttr(p_id_dispositivo character varying) RETURNS numeric
    LANGUAGE plpgsql
    AS $$
DECLARE v_mttr DECIMAL;
BEGIN
    SELECT AVG(EXTRACT(EPOCH FROM (fecha_cierre - fecha_apertura)) / 3600) INTO v_mttr
    FROM indusync.mantenimientos
    WHERE id_dispositivo = p_id_dispositivo
    AND tipo_mantenimiento = 'CORRECTIVO' AND estado = 'CERRADA';
    RETURN v_mttr;   -- NULL si aún no hay correctivos cerrados (no mostrar como 0)
END; $$;


ALTER FUNCTION indusync.calcular_mttr(p_id_dispositivo character varying) OWNER TO postgres;

--
-- Name: crear_ot_desde_alerta_critica(); Type: FUNCTION; Schema: indusync; Owner: postgres
--

CREATE FUNCTION indusync.crear_ot_desde_alerta_critica() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.severidad = 'CRITICA' THEN
        INSERT INTO indusync.mantenimientos
            (id_dispositivo, id_alerta, tipo_mantenimiento, estado, descripcion_trabajo, fecha_apertura)
        VALUES
            (NEW.id_dispositivo, NEW.id_alerta, 'CORRECTIVO', 'ABIERTA',
            'Generada automáticamente por alerta: ' || NEW.descripcion, NEW.timestamp_alerta);
    END IF;
    RETURN NEW;
END; $$;


ALTER FUNCTION indusync.crear_ot_desde_alerta_critica() OWNER TO postgres;

--
-- Name: crear_particion_siguiente_mes(); Type: FUNCTION; Schema: indusync; Owner: postgres
--

CREATE FUNCTION indusync.crear_particion_siguiente_mes() RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_date TIMESTAMP := DATE_TRUNC('month', CURRENT_DATE + INTERVAL '2 months');
    v_month TEXT := TO_CHAR(v_date, 'YYYY_MM');
BEGIN
    EXECUTE format('CREATE TABLE IF NOT EXISTS indusync.telemetria_%s
                    PARTITION OF indusync.telemetria
                    FOR VALUES FROM (%L) TO (%L)', v_month, v_date, v_date + INTERVAL '1 month');
END; $$;


ALTER FUNCTION indusync.crear_particion_siguiente_mes() OWNER TO postgres;

--
-- Name: depurar_particiones_antiguas(integer); Type: FUNCTION; Schema: indusync; Owner: postgres
--

CREATE FUNCTION indusync.depurar_particiones_antiguas(p_meses_a_conservar integer DEFAULT 24) RETURNS TABLE(particion_eliminada text)
    LANGUAGE plpgsql
    AS $_$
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
END; $_$;


ALTER FUNCTION indusync.depurar_particiones_antiguas(p_meses_a_conservar integer) OWNER TO postgres;

--
-- Name: FUNCTION depurar_particiones_antiguas(p_meses_a_conservar integer); Type: COMMENT; Schema: indusync; Owner: postgres
--

COMMENT ON FUNCTION indusync.depurar_particiones_antiguas(p_meses_a_conservar integer) IS 'Retención: llamar mensualmente (cron) con meses a conservar';


--
-- Name: extraer_campos_telemetria(); Type: FUNCTION; Schema: indusync; Owner: postgres
--

CREATE FUNCTION indusync.extraer_campos_telemetria() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
END; $$;


ALTER FUNCTION indusync.extraer_campos_telemetria() OWNER TO postgres;

--
-- Name: tenant_ok(integer); Type: FUNCTION; Schema: indusync; Owner: postgres
--

CREATE FUNCTION indusync.tenant_ok(p_id_empresa integer) RETURNS boolean
    LANGUAGE plpgsql STABLE
    AS $$
BEGIN
    IF COALESCE(current_setting('app.es_admin', true), 'false') = 'true' THEN
        RETURN TRUE;                                   -- ADMIN_INDUSYNC ve todo
    END IF;
    RETURN p_id_empresa =
        NULLIF(current_setting('app.id_empresa', true), '')::INTEGER;
END; $$;


ALTER FUNCTION indusync.tenant_ok(p_id_empresa integer) OWNER TO postgres;

--
-- Name: FUNCTION tenant_ok(p_id_empresa integer); Type: COMMENT; Schema: indusync; Owner: postgres
--

COMMENT ON FUNCTION indusync.tenant_ok(p_id_empresa integer) IS 'Evalúa aislamiento por empresa para políticas RLS';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: alertas; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.alertas (
    id_alerta integer NOT NULL,
    timestamp_alerta timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    timestamp_resolucion timestamp without time zone,
    id_dispositivo character varying(50),
    tipo_alerta character varying(50) NOT NULL,
    valor_lectura numeric(8,2),
    descripcion text,
    severidad character varying(20) DEFAULT 'MEDIA'::character varying,
    resuelto boolean DEFAULT false,
    CONSTRAINT alertas_severidad_check CHECK (((severidad)::text = ANY ((ARRAY['BAJA'::character varying, 'MEDIA'::character varying, 'ALTA'::character varying, 'CRITICA'::character varying])::text[])))
);

ALTER TABLE ONLY indusync.alertas FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.alertas OWNER TO postgres;

--
-- Name: alertas_id_alerta_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.alertas_id_alerta_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.alertas_id_alerta_seq OWNER TO postgres;

--
-- Name: alertas_id_alerta_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.alertas_id_alerta_seq OWNED BY indusync.alertas.id_alerta;


--
-- Name: configuracion_umbrales; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.configuracion_umbrales (
    id_config integer NOT NULL,
    id_dispositivo character varying(50),
    tipo_sensor character varying(50) NOT NULL,
    valor_maximo numeric(8,2),
    valor_minimo numeric(8,2),
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE ONLY indusync.configuracion_umbrales FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.configuracion_umbrales OWNER TO postgres;

--
-- Name: configuracion_umbrales_id_config_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.configuracion_umbrales_id_config_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.configuracion_umbrales_id_config_seq OWNER TO postgres;

--
-- Name: configuracion_umbrales_id_config_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.configuracion_umbrales_id_config_seq OWNED BY indusync.configuracion_umbrales.id_config;


--
-- Name: dispositivos; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.dispositivos (
    id_dispositivo character varying(50) NOT NULL,
    nombre_maquina character varying(100) NOT NULL,
    ubicacion_obra character varying(150),
    estado character varying(20) DEFAULT 'ACTIVO'::character varying,
    id_empresa integer,
    fecha_instalacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    ultima_conexion timestamp without time zone,
    firmware_version character varying(20) DEFAULT '1.0.0'::character varying,
    garantia_hasta date,
    CONSTRAINT dispositivos_estado_check CHECK (((estado)::text = ANY ((ARRAY['ACTIVO'::character varying, 'INACTIVO'::character varying, 'MANTENIMIENTO'::character varying])::text[])))
);

ALTER TABLE ONLY indusync.dispositivos FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.dispositivos OWNER TO postgres;

--
-- Name: empresas; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.empresas (
    id_empresa integer NOT NULL,
    nombre_empresa character varying(100) NOT NULL,
    nit character varying(20),
    direccion character varying(200),
    telefono character varying(20),
    email_contacto character varying(100),
    fecha_registro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    activo boolean DEFAULT true
);

ALTER TABLE ONLY indusync.empresas FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.empresas OWNER TO postgres;

--
-- Name: empresas_id_empresa_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.empresas_id_empresa_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.empresas_id_empresa_seq OWNER TO postgres;

--
-- Name: empresas_id_empresa_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.empresas_id_empresa_seq OWNED BY indusync.empresas.id_empresa;


--
-- Name: especificaciones_maquina; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.especificaciones_maquina (
    id_dispositivo character varying(50) NOT NULL,
    marca character varying(50),
    modelo character varying(50),
    numero_serie character varying(50),
    tipo_maquina character varying(100) DEFAULT 'Motobomba de concreto'::character varying,
    capacidad_m3h numeric(6,2),
    presion_max_bar numeric(8,2),
    potencia_motor_hp integer,
    tipo_energia character varying(30),
    fecha_fabricacion date
);

ALTER TABLE ONLY indusync.especificaciones_maquina FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.especificaciones_maquina OWNER TO postgres;

--
-- Name: facturas; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.facturas (
    id_factura integer NOT NULL,
    id_suscripcion integer,
    id_empresa integer,
    fecha timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    monto numeric(12,2) NOT NULL,
    metodo_pago character varying(20),
    estado character varying(20) DEFAULT 'PAGADA'::character varying,
    CONSTRAINT facturas_estado_check CHECK (((estado)::text = ANY ((ARRAY['PAGADA'::character varying, 'PENDIENTE'::character varying, 'FALLIDA'::character varying])::text[])))
);

ALTER TABLE ONLY indusync.facturas FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.facturas OWNER TO postgres;

--
-- Name: facturas_id_factura_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.facturas_id_factura_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.facturas_id_factura_seq OWNER TO postgres;

--
-- Name: facturas_id_factura_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.facturas_id_factura_seq OWNED BY indusync.facturas.id_factura;


--
-- Name: mantenimientos; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.mantenimientos (
    id_mantenimiento integer NOT NULL,
    id_dispositivo character varying(50),
    id_alerta integer,
    tipo_mantenimiento character varying(20) NOT NULL,
    estado character varying(20) DEFAULT 'ABIERTA'::character varying NOT NULL,
    descripcion_trabajo text NOT NULL,
    tecnico_responsable character varying(100),
    fecha_apertura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_cierre timestamp without time zone,
    costo numeric(12,2),
    CONSTRAINT mantenimientos_check CHECK (((fecha_cierre IS NULL) OR (fecha_cierre >= fecha_apertura))),
    CONSTRAINT mantenimientos_estado_check CHECK (((estado)::text = ANY ((ARRAY['ABIERTA'::character varying, 'EN_PROGRESO'::character varying, 'CERRADA'::character varying])::text[]))),
    CONSTRAINT mantenimientos_tipo_mantenimiento_check CHECK (((tipo_mantenimiento)::text = ANY ((ARRAY['PREVENTIVO'::character varying, 'CORRECTIVO'::character varying])::text[])))
);

ALTER TABLE ONLY indusync.mantenimientos FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.mantenimientos OWNER TO postgres;

--
-- Name: TABLE mantenimientos; Type: COMMENT; Schema: indusync; Owner: postgres
--

COMMENT ON TABLE indusync.mantenimientos IS 'OTs con ciclo apertura→cierre; fuente real de MTBF/MTTR';


--
-- Name: mantenimientos_id_mantenimiento_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.mantenimientos_id_mantenimiento_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.mantenimientos_id_mantenimiento_seq OWNER TO postgres;

--
-- Name: mantenimientos_id_mantenimiento_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.mantenimientos_id_mantenimiento_seq OWNED BY indusync.mantenimientos.id_mantenimiento;


--
-- Name: movimientos_inventario; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.movimientos_inventario (
    id_movimiento integer NOT NULL,
    id_repuesto integer,
    id_mantenimiento integer,
    tipo_movimiento character varying(10),
    cantidad integer NOT NULL,
    fecha timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    observacion text,
    CONSTRAINT movimientos_inventario_tipo_movimiento_check CHECK (((tipo_movimiento)::text = ANY ((ARRAY['ENTRADA'::character varying, 'SALIDA'::character varying])::text[])))
);

ALTER TABLE ONLY indusync.movimientos_inventario FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.movimientos_inventario OWNER TO postgres;

--
-- Name: movimientos_inventario_id_movimiento_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.movimientos_inventario_id_movimiento_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.movimientos_inventario_id_movimiento_seq OWNER TO postgres;

--
-- Name: movimientos_inventario_id_movimiento_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.movimientos_inventario_id_movimiento_seq OWNED BY indusync.movimientos_inventario.id_movimiento;


--
-- Name: repuestos; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.repuestos (
    id_repuesto integer NOT NULL,
    nombre character varying(100) NOT NULL,
    codigo_qr character varying(50) NOT NULL,
    descripcion text,
    stock_actual integer DEFAULT 0 NOT NULL,
    stock_minimo integer DEFAULT 5 NOT NULL,
    precio_unitario numeric(12,2),
    id_empresa integer
);

ALTER TABLE ONLY indusync.repuestos FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.repuestos OWNER TO postgres;

--
-- Name: repuestos_id_repuesto_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.repuestos_id_repuesto_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.repuestos_id_repuesto_seq OWNER TO postgres;

--
-- Name: repuestos_id_repuesto_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.repuestos_id_repuesto_seq OWNED BY indusync.repuestos.id_repuesto;


--
-- Name: roles; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.roles (
    id_rol integer NOT NULL,
    nombre_rol character varying(30) NOT NULL,
    descripcion text
);


ALTER TABLE indusync.roles OWNER TO postgres;

--
-- Name: roles_id_rol_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.roles_id_rol_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.roles_id_rol_seq OWNER TO postgres;

--
-- Name: roles_id_rol_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.roles_id_rol_seq OWNED BY indusync.roles.id_rol;


--
-- Name: suscripciones; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.suscripciones (
    id_suscripcion integer NOT NULL,
    id_empresa integer,
    plan character varying(20) NOT NULL,
    max_maquinas integer NOT NULL,
    precio_mensual numeric(12,2) NOT NULL,
    fecha_inicio date DEFAULT CURRENT_DATE,
    fecha_renovacion date NOT NULL,
    metodo_pago character varying(20),
    estado character varying(20) DEFAULT 'ACTIVA'::character varying,
    CONSTRAINT suscripciones_estado_check CHECK (((estado)::text = ANY ((ARRAY['ACTIVA'::character varying, 'VENCIDA'::character varying, 'CANCELADA'::character varying])::text[]))),
    CONSTRAINT suscripciones_plan_check CHECK (((plan)::text = ANY ((ARRAY['BASICO'::character varying, 'PROFESIONAL'::character varying, 'CORPORATIVO'::character varying])::text[])))
);

ALTER TABLE ONLY indusync.suscripciones FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.suscripciones OWNER TO postgres;

--
-- Name: suscripciones_id_suscripcion_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.suscripciones_id_suscripcion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.suscripciones_id_suscripcion_seq OWNER TO postgres;

--
-- Name: suscripciones_id_suscripcion_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.suscripciones_id_suscripcion_seq OWNED BY indusync.suscripciones.id_suscripcion;


--
-- Name: telemetria; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria (
    id_telemetria bigint NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
)
PARTITION BY RANGE (timestamp_lectura);

ALTER TABLE ONLY indusync.telemetria FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.telemetria OWNER TO postgres;

--
-- Name: TABLE telemetria; Type: COMMENT; Schema: indusync; Owner: postgres
--

COMMENT ON TABLE indusync.telemetria IS 'Datos IoT 10 Hz particionados por mes; historico=true = buffer offline';


--
-- Name: telemetria_id_telemetria_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.telemetria_id_telemetria_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.telemetria_id_telemetria_seq OWNER TO postgres;

--
-- Name: telemetria_id_telemetria_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.telemetria_id_telemetria_seq OWNED BY indusync.telemetria.id_telemetria;


--
-- Name: telemetria_2026_07; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2026_07 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2026_07 OWNER TO postgres;

--
-- Name: telemetria_2026_08; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2026_08 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2026_08 OWNER TO postgres;

--
-- Name: telemetria_2026_09; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2026_09 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2026_09 OWNER TO postgres;

--
-- Name: telemetria_2026_10; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2026_10 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2026_10 OWNER TO postgres;

--
-- Name: telemetria_2026_11; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2026_11 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2026_11 OWNER TO postgres;

--
-- Name: telemetria_2026_12; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2026_12 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2026_12 OWNER TO postgres;

--
-- Name: telemetria_2027_01; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2027_01 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2027_01 OWNER TO postgres;

--
-- Name: telemetria_2027_02; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2027_02 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2027_02 OWNER TO postgres;

--
-- Name: telemetria_2027_03; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2027_03 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2027_03 OWNER TO postgres;

--
-- Name: telemetria_2027_04; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2027_04 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2027_04 OWNER TO postgres;

--
-- Name: telemetria_2027_05; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2027_05 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2027_05 OWNER TO postgres;

--
-- Name: telemetria_2027_06; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2027_06 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2027_06 OWNER TO postgres;

--
-- Name: telemetria_2027_07; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2027_07 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2027_07 OWNER TO postgres;

--
-- Name: telemetria_2027_08; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2027_08 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2027_08 OWNER TO postgres;

--
-- Name: telemetria_2027_09; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_2027_09 (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_2027_09 OWNER TO postgres;

--
-- Name: telemetria_default; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.telemetria_default (
    id_telemetria bigint DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass) NOT NULL,
    timestamp_lectura timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_dispositivo character varying(50) NOT NULL,
    payload_raw jsonb NOT NULL,
    presion numeric(8,2),
    corriente numeric(8,2),
    temperatura numeric(6,2),
    vibracion numeric(8,4),
    alerta boolean DEFAULT false,
    motivo_alerta character varying(100),
    nivel_riesgo character varying(20),
    porcentaje_riesgo numeric(5,1),
    estado_conexion character varying(20) DEFAULT 'EN_LINEA'::character varying,
    historico boolean DEFAULT false NOT NULL
);


ALTER TABLE indusync.telemetria_default OWNER TO postgres;

--
-- Name: usuarios; Type: TABLE; Schema: indusync; Owner: postgres
--

CREATE TABLE indusync.usuarios (
    id_usuario integer NOT NULL,
    nombre_usuario character varying(50) NOT NULL,
    email character varying(100) NOT NULL,
    password_hash character varying(255) NOT NULL,
    id_rol integer,
    id_empresa integer,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso timestamp without time zone,
    activo boolean DEFAULT true
);

ALTER TABLE ONLY indusync.usuarios FORCE ROW LEVEL SECURITY;


ALTER TABLE indusync.usuarios OWNER TO postgres;

--
-- Name: usuarios_id_usuario_seq; Type: SEQUENCE; Schema: indusync; Owner: postgres
--

CREATE SEQUENCE indusync.usuarios_id_usuario_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE indusync.usuarios_id_usuario_seq OWNER TO postgres;

--
-- Name: usuarios_id_usuario_seq; Type: SEQUENCE OWNED BY; Schema: indusync; Owner: postgres
--

ALTER SEQUENCE indusync.usuarios_id_usuario_seq OWNED BY indusync.usuarios.id_usuario;


--
-- Name: vw_alertas_pendientes; Type: VIEW; Schema: indusync; Owner: postgres
--

CREATE VIEW indusync.vw_alertas_pendientes WITH (security_invoker='true') AS
 SELECT a.id_alerta,
    a.timestamp_alerta,
    a.id_dispositivo,
    d.nombre_maquina,
    a.tipo_alerta,
    a.descripcion,
    a.severidad,
    (EXTRACT(epoch FROM (now() - (a.timestamp_alerta)::timestamp with time zone)) / (3600)::numeric) AS horas_en_alerta
   FROM (indusync.alertas a
     JOIN indusync.dispositivos d ON (((a.id_dispositivo)::text = (d.id_dispositivo)::text)))
  WHERE (a.resuelto = false)
  ORDER BY a.timestamp_alerta DESC;


ALTER TABLE indusync.vw_alertas_pendientes OWNER TO postgres;

--
-- Name: vw_kpis_mantenimiento; Type: VIEW; Schema: indusync; Owner: postgres
--

CREATE VIEW indusync.vw_kpis_mantenimiento WITH (security_invoker='true') AS
 SELECT d.id_dispositivo,
    d.nombre_maquina,
    indusync.calcular_mttr(d.id_dispositivo) AS mttr_horas,
    indusync.calcular_mtbf(d.id_dispositivo) AS mtbf_horas,
    ( SELECT calcular_disponibilidad.disponibilidad
           FROM indusync.calcular_disponibilidad(d.id_dispositivo, (now() - '90 days'::interval), now()) calcular_disponibilidad(total_horas, horas_falla, disponibilidad)) AS disponibilidad_90d,
    ( SELECT count(*) AS count
           FROM indusync.mantenimientos m
          WHERE (((m.id_dispositivo)::text = (d.id_dispositivo)::text) AND ((m.estado)::text <> 'CERRADA'::text))) AS ot_abiertas
   FROM indusync.dispositivos d;


ALTER TABLE indusync.vw_kpis_mantenimiento OWNER TO postgres;

--
-- Name: vw_maquinas_mudas; Type: VIEW; Schema: indusync; Owner: postgres
--

CREATE VIEW indusync.vw_maquinas_mudas WITH (security_invoker='true') AS
 SELECT d.id_dispositivo,
    d.nombre_maquina,
    d.ubicacion_obra,
    d.ultima_conexion,
    round((EXTRACT(epoch FROM (now() - (d.ultima_conexion)::timestamp with time zone)) / (60)::numeric)) AS minutos_sin_conexion
   FROM indusync.dispositivos d
  WHERE (((d.estado)::text = 'ACTIVO'::text) AND ((d.ultima_conexion IS NULL) OR (d.ultima_conexion < (now() - '00:30:00'::interval))));


ALTER TABLE indusync.vw_maquinas_mudas OWNER TO postgres;

--
-- Name: vw_metricas_dispositivo; Type: VIEW; Schema: indusync; Owner: postgres
--

CREATE VIEW indusync.vw_metricas_dispositivo WITH (security_invoker='true') AS
 SELECT telemetria.id_dispositivo,
    count(*) AS total_lecturas,
    max(telemetria.timestamp_lectura) AS ultima_lectura,
    avg(telemetria.temperatura) AS temp_promedio,
    max(telemetria.temperatura) AS temp_maxima,
    avg(telemetria.presion) AS presion_promedio,
    max(telemetria.presion) AS presion_maxima,
    count(
        CASE
            WHEN telemetria.alerta THEN 1
            ELSE NULL::integer
        END) AS alertas_activas,
    count(
        CASE
            WHEN telemetria.historico THEN 1
            ELSE NULL::integer
        END) AS lecturas_recuperadas
   FROM indusync.telemetria
  GROUP BY telemetria.id_dispositivo;


ALTER TABLE indusync.vw_metricas_dispositivo OWNER TO postgres;

--
-- Name: vw_mrr; Type: VIEW; Schema: indusync; Owner: postgres
--

CREATE VIEW indusync.vw_mrr WITH (security_invoker='true') AS
 SELECT count(*) AS clientes_activos,
    sum(suscripciones.precio_mensual) AS mrr,
    round((sum(suscripciones.precio_mensual) / (NULLIF(count(*), 0))::numeric), 2) AS arpu
   FROM indusync.suscripciones
  WHERE ((suscripciones.estado)::text = 'ACTIVA'::text);


ALTER TABLE indusync.vw_mrr OWNER TO postgres;

--
-- Name: vw_ultima_lectura; Type: VIEW; Schema: indusync; Owner: postgres
--

CREATE VIEW indusync.vw_ultima_lectura WITH (security_invoker='true') AS
 WITH ultimos AS (
         SELECT DISTINCT ON (telemetria.id_dispositivo) telemetria.id_dispositivo,
            telemetria.timestamp_lectura,
            telemetria.presion,
            telemetria.temperatura,
            telemetria.vibracion,
            telemetria.alerta,
            telemetria.motivo_alerta,
            telemetria.nivel_riesgo,
            telemetria.porcentaje_riesgo,
            telemetria.estado_conexion,
            telemetria.historico
           FROM indusync.telemetria
          ORDER BY telemetria.id_dispositivo, telemetria.timestamp_lectura DESC
        )
 SELECT d.nombre_maquina,
    d.ubicacion_obra,
    d.estado,
    u.id_dispositivo,
    u.timestamp_lectura,
    u.presion,
    u.temperatura,
    u.vibracion,
    u.alerta,
    u.motivo_alerta,
    u.nivel_riesgo,
    u.porcentaje_riesgo,
    u.estado_conexion,
    u.historico
   FROM (ultimos u
     JOIN indusync.dispositivos d ON (((u.id_dispositivo)::text = (d.id_dispositivo)::text)));


ALTER TABLE indusync.vw_ultima_lectura OWNER TO postgres;

--
-- Name: telemetria_2026_07; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2026_07 FOR VALUES FROM ('2026-07-01 00:00:00') TO ('2026-08-01 00:00:00');


--
-- Name: telemetria_2026_08; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2026_08 FOR VALUES FROM ('2026-08-01 00:00:00') TO ('2026-09-01 00:00:00');


--
-- Name: telemetria_2026_09; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2026_09 FOR VALUES FROM ('2026-09-01 00:00:00') TO ('2026-10-01 00:00:00');


--
-- Name: telemetria_2026_10; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2026_10 FOR VALUES FROM ('2026-10-01 00:00:00') TO ('2026-11-01 00:00:00');


--
-- Name: telemetria_2026_11; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2026_11 FOR VALUES FROM ('2026-11-01 00:00:00') TO ('2026-12-01 00:00:00');


--
-- Name: telemetria_2026_12; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2026_12 FOR VALUES FROM ('2026-12-01 00:00:00') TO ('2027-01-01 00:00:00');


--
-- Name: telemetria_2027_01; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2027_01 FOR VALUES FROM ('2027-01-01 00:00:00') TO ('2027-02-01 00:00:00');


--
-- Name: telemetria_2027_02; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2027_02 FOR VALUES FROM ('2027-02-01 00:00:00') TO ('2027-03-01 00:00:00');


--
-- Name: telemetria_2027_03; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2027_03 FOR VALUES FROM ('2027-03-01 00:00:00') TO ('2027-04-01 00:00:00');


--
-- Name: telemetria_2027_04; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2027_04 FOR VALUES FROM ('2027-04-01 00:00:00') TO ('2027-05-01 00:00:00');


--
-- Name: telemetria_2027_05; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2027_05 FOR VALUES FROM ('2027-05-01 00:00:00') TO ('2027-06-01 00:00:00');


--
-- Name: telemetria_2027_06; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2027_06 FOR VALUES FROM ('2027-06-01 00:00:00') TO ('2027-07-01 00:00:00');


--
-- Name: telemetria_2027_07; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2027_07 FOR VALUES FROM ('2027-07-01 00:00:00') TO ('2027-08-01 00:00:00');


--
-- Name: telemetria_2027_08; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2027_08 FOR VALUES FROM ('2027-08-01 00:00:00') TO ('2027-09-01 00:00:00');


--
-- Name: telemetria_2027_09; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_2027_09 FOR VALUES FROM ('2027-09-01 00:00:00') TO ('2027-10-01 00:00:00');


--
-- Name: telemetria_default; Type: TABLE ATTACH; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ATTACH PARTITION indusync.telemetria_default DEFAULT;


--
-- Name: alertas id_alerta; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.alertas ALTER COLUMN id_alerta SET DEFAULT nextval('indusync.alertas_id_alerta_seq'::regclass);


--
-- Name: configuracion_umbrales id_config; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.configuracion_umbrales ALTER COLUMN id_config SET DEFAULT nextval('indusync.configuracion_umbrales_id_config_seq'::regclass);


--
-- Name: empresas id_empresa; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.empresas ALTER COLUMN id_empresa SET DEFAULT nextval('indusync.empresas_id_empresa_seq'::regclass);


--
-- Name: facturas id_factura; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.facturas ALTER COLUMN id_factura SET DEFAULT nextval('indusync.facturas_id_factura_seq'::regclass);


--
-- Name: mantenimientos id_mantenimiento; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.mantenimientos ALTER COLUMN id_mantenimiento SET DEFAULT nextval('indusync.mantenimientos_id_mantenimiento_seq'::regclass);


--
-- Name: movimientos_inventario id_movimiento; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.movimientos_inventario ALTER COLUMN id_movimiento SET DEFAULT nextval('indusync.movimientos_inventario_id_movimiento_seq'::regclass);


--
-- Name: repuestos id_repuesto; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.repuestos ALTER COLUMN id_repuesto SET DEFAULT nextval('indusync.repuestos_id_repuesto_seq'::regclass);


--
-- Name: roles id_rol; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.roles ALTER COLUMN id_rol SET DEFAULT nextval('indusync.roles_id_rol_seq'::regclass);


--
-- Name: suscripciones id_suscripcion; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.suscripciones ALTER COLUMN id_suscripcion SET DEFAULT nextval('indusync.suscripciones_id_suscripcion_seq'::regclass);


--
-- Name: telemetria id_telemetria; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria ALTER COLUMN id_telemetria SET DEFAULT nextval('indusync.telemetria_id_telemetria_seq'::regclass);


--
-- Name: usuarios id_usuario; Type: DEFAULT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.usuarios ALTER COLUMN id_usuario SET DEFAULT nextval('indusync.usuarios_id_usuario_seq'::regclass);


--
-- Name: alertas alertas_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.alertas
    ADD CONSTRAINT alertas_pkey PRIMARY KEY (id_alerta);


--
-- Name: configuracion_umbrales configuracion_umbrales_id_dispositivo_tipo_sensor_key; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.configuracion_umbrales
    ADD CONSTRAINT configuracion_umbrales_id_dispositivo_tipo_sensor_key UNIQUE (id_dispositivo, tipo_sensor);


--
-- Name: configuracion_umbrales configuracion_umbrales_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.configuracion_umbrales
    ADD CONSTRAINT configuracion_umbrales_pkey PRIMARY KEY (id_config);


--
-- Name: dispositivos dispositivos_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.dispositivos
    ADD CONSTRAINT dispositivos_pkey PRIMARY KEY (id_dispositivo);


--
-- Name: empresas empresas_nit_key; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.empresas
    ADD CONSTRAINT empresas_nit_key UNIQUE (nit);


--
-- Name: empresas empresas_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.empresas
    ADD CONSTRAINT empresas_pkey PRIMARY KEY (id_empresa);


--
-- Name: especificaciones_maquina especificaciones_maquina_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.especificaciones_maquina
    ADD CONSTRAINT especificaciones_maquina_pkey PRIMARY KEY (id_dispositivo);


--
-- Name: facturas facturas_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.facturas
    ADD CONSTRAINT facturas_pkey PRIMARY KEY (id_factura);


--
-- Name: mantenimientos mantenimientos_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.mantenimientos
    ADD CONSTRAINT mantenimientos_pkey PRIMARY KEY (id_mantenimiento);


--
-- Name: movimientos_inventario movimientos_inventario_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.movimientos_inventario
    ADD CONSTRAINT movimientos_inventario_pkey PRIMARY KEY (id_movimiento);


--
-- Name: repuestos repuestos_codigo_qr_key; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.repuestos
    ADD CONSTRAINT repuestos_codigo_qr_key UNIQUE (codigo_qr);


--
-- Name: repuestos repuestos_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.repuestos
    ADD CONSTRAINT repuestos_pkey PRIMARY KEY (id_repuesto);


--
-- Name: roles roles_nombre_rol_key; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.roles
    ADD CONSTRAINT roles_nombre_rol_key UNIQUE (nombre_rol);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id_rol);


--
-- Name: suscripciones suscripciones_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.suscripciones
    ADD CONSTRAINT suscripciones_pkey PRIMARY KEY (id_suscripcion);


--
-- Name: telemetria telemetria_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria
    ADD CONSTRAINT telemetria_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2026_07 telemetria_2026_07_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2026_07
    ADD CONSTRAINT telemetria_2026_07_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2026_08 telemetria_2026_08_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2026_08
    ADD CONSTRAINT telemetria_2026_08_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2026_09 telemetria_2026_09_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2026_09
    ADD CONSTRAINT telemetria_2026_09_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2026_10 telemetria_2026_10_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2026_10
    ADD CONSTRAINT telemetria_2026_10_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2026_11 telemetria_2026_11_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2026_11
    ADD CONSTRAINT telemetria_2026_11_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2026_12 telemetria_2026_12_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2026_12
    ADD CONSTRAINT telemetria_2026_12_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2027_01 telemetria_2027_01_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2027_01
    ADD CONSTRAINT telemetria_2027_01_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2027_02 telemetria_2027_02_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2027_02
    ADD CONSTRAINT telemetria_2027_02_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2027_03 telemetria_2027_03_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2027_03
    ADD CONSTRAINT telemetria_2027_03_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2027_04 telemetria_2027_04_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2027_04
    ADD CONSTRAINT telemetria_2027_04_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2027_05 telemetria_2027_05_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2027_05
    ADD CONSTRAINT telemetria_2027_05_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2027_06 telemetria_2027_06_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2027_06
    ADD CONSTRAINT telemetria_2027_06_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2027_07 telemetria_2027_07_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2027_07
    ADD CONSTRAINT telemetria_2027_07_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2027_08 telemetria_2027_08_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2027_08
    ADD CONSTRAINT telemetria_2027_08_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_2027_09 telemetria_2027_09_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_2027_09
    ADD CONSTRAINT telemetria_2027_09_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: telemetria_default telemetria_default_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.telemetria_default
    ADD CONSTRAINT telemetria_default_pkey PRIMARY KEY (id_telemetria, timestamp_lectura);


--
-- Name: usuarios usuarios_email_key; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.usuarios
    ADD CONSTRAINT usuarios_email_key UNIQUE (email);


--
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id_usuario);


--
-- Name: idx_alertas_dedupe; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE UNIQUE INDEX idx_alertas_dedupe ON indusync.alertas USING btree (id_dispositivo, tipo_alerta, date_trunc('minute'::text, timestamp_alerta)) WHERE (resuelto = false);


--
-- Name: idx_alertas_dispositivo; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_alertas_dispositivo ON indusync.alertas USING btree (id_dispositivo);


--
-- Name: idx_alertas_pendientes; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_alertas_pendientes ON indusync.alertas USING btree (id_dispositivo) WHERE (resuelto = false);


--
-- Name: idx_dispositivos_empresa; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_dispositivos_empresa ON indusync.dispositivos USING btree (id_empresa);


--
-- Name: idx_facturas_empresa; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_facturas_empresa ON indusync.facturas USING btree (id_empresa);


--
-- Name: idx_facturas_suscripcion; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_facturas_suscripcion ON indusync.facturas USING btree (id_suscripcion);


--
-- Name: idx_mantenimientos_alerta; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_mantenimientos_alerta ON indusync.mantenimientos USING btree (id_alerta);


--
-- Name: idx_mantenimientos_dispositivo; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_mantenimientos_dispositivo ON indusync.mantenimientos USING btree (id_dispositivo, fecha_apertura DESC);


--
-- Name: idx_movimientos_mantenimiento; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_movimientos_mantenimiento ON indusync.movimientos_inventario USING btree (id_mantenimiento);


--
-- Name: idx_movimientos_repuesto; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_movimientos_repuesto ON indusync.movimientos_inventario USING btree (id_repuesto);


--
-- Name: idx_suscripciones_empresa; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_suscripciones_empresa ON indusync.suscripciones USING btree (id_empresa);


--
-- Name: idx_telemetria_dispositivo_time; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_telemetria_dispositivo_time ON ONLY indusync.telemetria USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: idx_telemetria_historico; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_telemetria_historico ON ONLY indusync.telemetria USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: idx_telemetria_payload; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_telemetria_payload ON ONLY indusync.telemetria USING gin (payload_raw);


--
-- Name: idx_usuarios_empresa; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX idx_usuarios_empresa ON indusync.usuarios USING btree (id_empresa);


--
-- Name: telemetria_2026_07_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_07_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2026_07 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2026_07_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_07_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2026_07 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2026_07_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_07_payload_raw_idx ON indusync.telemetria_2026_07 USING gin (payload_raw);


--
-- Name: telemetria_2026_08_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_08_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2026_08 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2026_08_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_08_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2026_08 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2026_08_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_08_payload_raw_idx ON indusync.telemetria_2026_08 USING gin (payload_raw);


--
-- Name: telemetria_2026_09_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_09_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2026_09 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2026_09_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_09_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2026_09 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2026_09_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_09_payload_raw_idx ON indusync.telemetria_2026_09 USING gin (payload_raw);


--
-- Name: telemetria_2026_10_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_10_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2026_10 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2026_10_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_10_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2026_10 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2026_10_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_10_payload_raw_idx ON indusync.telemetria_2026_10 USING gin (payload_raw);


--
-- Name: telemetria_2026_11_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_11_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2026_11 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2026_11_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_11_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2026_11 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2026_11_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_11_payload_raw_idx ON indusync.telemetria_2026_11 USING gin (payload_raw);


--
-- Name: telemetria_2026_12_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_12_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2026_12 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2026_12_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_12_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2026_12 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2026_12_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2026_12_payload_raw_idx ON indusync.telemetria_2026_12 USING gin (payload_raw);


--
-- Name: telemetria_2027_01_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_01_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2027_01 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2027_01_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_01_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2027_01 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2027_01_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_01_payload_raw_idx ON indusync.telemetria_2027_01 USING gin (payload_raw);


--
-- Name: telemetria_2027_02_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_02_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2027_02 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2027_02_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_02_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2027_02 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2027_02_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_02_payload_raw_idx ON indusync.telemetria_2027_02 USING gin (payload_raw);


--
-- Name: telemetria_2027_03_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_03_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2027_03 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2027_03_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_03_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2027_03 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2027_03_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_03_payload_raw_idx ON indusync.telemetria_2027_03 USING gin (payload_raw);


--
-- Name: telemetria_2027_04_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_04_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2027_04 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2027_04_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_04_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2027_04 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2027_04_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_04_payload_raw_idx ON indusync.telemetria_2027_04 USING gin (payload_raw);


--
-- Name: telemetria_2027_05_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_05_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2027_05 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2027_05_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_05_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2027_05 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2027_05_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_05_payload_raw_idx ON indusync.telemetria_2027_05 USING gin (payload_raw);


--
-- Name: telemetria_2027_06_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_06_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2027_06 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2027_06_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_06_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2027_06 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2027_06_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_06_payload_raw_idx ON indusync.telemetria_2027_06 USING gin (payload_raw);


--
-- Name: telemetria_2027_07_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_07_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2027_07 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2027_07_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_07_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2027_07 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2027_07_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_07_payload_raw_idx ON indusync.telemetria_2027_07 USING gin (payload_raw);


--
-- Name: telemetria_2027_08_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_08_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2027_08 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2027_08_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_08_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2027_08 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2027_08_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_08_payload_raw_idx ON indusync.telemetria_2027_08 USING gin (payload_raw);


--
-- Name: telemetria_2027_09_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_09_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_2027_09 USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_2027_09_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_09_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_2027_09 USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_2027_09_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_2027_09_payload_raw_idx ON indusync.telemetria_2027_09 USING gin (payload_raw);


--
-- Name: telemetria_default_id_dispositivo_timestamp_lectura_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_default_id_dispositivo_timestamp_lectura_idx ON indusync.telemetria_default USING btree (id_dispositivo, timestamp_lectura DESC);


--
-- Name: telemetria_default_id_dispositivo_timestamp_lectura_idx1; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_default_id_dispositivo_timestamp_lectura_idx1 ON indusync.telemetria_default USING btree (id_dispositivo, timestamp_lectura DESC) WHERE historico;


--
-- Name: telemetria_default_payload_raw_idx; Type: INDEX; Schema: indusync; Owner: postgres
--

CREATE INDEX telemetria_default_payload_raw_idx ON indusync.telemetria_default USING gin (payload_raw);


--
-- Name: telemetria_2026_07_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2026_07_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2026_07_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2026_07_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2026_07_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2026_07_payload_raw_idx;


--
-- Name: telemetria_2026_07_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2026_07_pkey;


--
-- Name: telemetria_2026_08_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2026_08_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2026_08_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2026_08_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2026_08_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2026_08_payload_raw_idx;


--
-- Name: telemetria_2026_08_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2026_08_pkey;


--
-- Name: telemetria_2026_09_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2026_09_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2026_09_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2026_09_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2026_09_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2026_09_payload_raw_idx;


--
-- Name: telemetria_2026_09_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2026_09_pkey;


--
-- Name: telemetria_2026_10_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2026_10_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2026_10_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2026_10_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2026_10_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2026_10_payload_raw_idx;


--
-- Name: telemetria_2026_10_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2026_10_pkey;


--
-- Name: telemetria_2026_11_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2026_11_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2026_11_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2026_11_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2026_11_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2026_11_payload_raw_idx;


--
-- Name: telemetria_2026_11_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2026_11_pkey;


--
-- Name: telemetria_2026_12_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2026_12_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2026_12_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2026_12_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2026_12_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2026_12_payload_raw_idx;


--
-- Name: telemetria_2026_12_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2026_12_pkey;


--
-- Name: telemetria_2027_01_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2027_01_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2027_01_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2027_01_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2027_01_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2027_01_payload_raw_idx;


--
-- Name: telemetria_2027_01_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2027_01_pkey;


--
-- Name: telemetria_2027_02_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2027_02_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2027_02_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2027_02_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2027_02_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2027_02_payload_raw_idx;


--
-- Name: telemetria_2027_02_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2027_02_pkey;


--
-- Name: telemetria_2027_03_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2027_03_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2027_03_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2027_03_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2027_03_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2027_03_payload_raw_idx;


--
-- Name: telemetria_2027_03_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2027_03_pkey;


--
-- Name: telemetria_2027_04_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2027_04_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2027_04_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2027_04_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2027_04_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2027_04_payload_raw_idx;


--
-- Name: telemetria_2027_04_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2027_04_pkey;


--
-- Name: telemetria_2027_05_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2027_05_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2027_05_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2027_05_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2027_05_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2027_05_payload_raw_idx;


--
-- Name: telemetria_2027_05_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2027_05_pkey;


--
-- Name: telemetria_2027_06_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2027_06_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2027_06_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2027_06_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2027_06_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2027_06_payload_raw_idx;


--
-- Name: telemetria_2027_06_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2027_06_pkey;


--
-- Name: telemetria_2027_07_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2027_07_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2027_07_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2027_07_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2027_07_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2027_07_payload_raw_idx;


--
-- Name: telemetria_2027_07_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2027_07_pkey;


--
-- Name: telemetria_2027_08_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2027_08_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2027_08_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2027_08_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2027_08_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2027_08_payload_raw_idx;


--
-- Name: telemetria_2027_08_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2027_08_pkey;


--
-- Name: telemetria_2027_09_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_2027_09_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_2027_09_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_2027_09_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_2027_09_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_2027_09_payload_raw_idx;


--
-- Name: telemetria_2027_09_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_2027_09_pkey;


--
-- Name: telemetria_default_id_dispositivo_timestamp_lectura_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_dispositivo_time ATTACH PARTITION indusync.telemetria_default_id_dispositivo_timestamp_lectura_idx;


--
-- Name: telemetria_default_id_dispositivo_timestamp_lectura_idx1; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_historico ATTACH PARTITION indusync.telemetria_default_id_dispositivo_timestamp_lectura_idx1;


--
-- Name: telemetria_default_payload_raw_idx; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.idx_telemetria_payload ATTACH PARTITION indusync.telemetria_default_payload_raw_idx;


--
-- Name: telemetria_default_pkey; Type: INDEX ATTACH; Schema: indusync; Owner: postgres
--

ALTER INDEX indusync.telemetria_pkey ATTACH PARTITION indusync.telemetria_default_pkey;


--
-- Name: movimientos_inventario trigger_actualizar_stock; Type: TRIGGER; Schema: indusync; Owner: postgres
--

CREATE TRIGGER trigger_actualizar_stock AFTER INSERT ON indusync.movimientos_inventario FOR EACH ROW EXECUTE FUNCTION indusync.actualizar_stock_repuesto();


--
-- Name: telemetria trigger_extraer_telemetria; Type: TRIGGER; Schema: indusync; Owner: postgres
--

CREATE TRIGGER trigger_extraer_telemetria BEFORE INSERT ON indusync.telemetria FOR EACH ROW EXECUTE FUNCTION indusync.extraer_campos_telemetria();


--
-- Name: alertas trigger_ot_alerta_critica; Type: TRIGGER; Schema: indusync; Owner: postgres
--

CREATE TRIGGER trigger_ot_alerta_critica AFTER INSERT ON indusync.alertas FOR EACH ROW EXECUTE FUNCTION indusync.crear_ot_desde_alerta_critica();


--
-- Name: TRIGGER trigger_ot_alerta_critica ON alertas; Type: COMMENT; Schema: indusync; Owner: postgres
--

COMMENT ON TRIGGER trigger_ot_alerta_critica ON indusync.alertas IS 'Alerta CRÍTICA => OT correctiva automática';


--
-- Name: alertas alertas_id_dispositivo_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.alertas
    ADD CONSTRAINT alertas_id_dispositivo_fkey FOREIGN KEY (id_dispositivo) REFERENCES indusync.dispositivos(id_dispositivo);


--
-- Name: configuracion_umbrales configuracion_umbrales_id_dispositivo_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.configuracion_umbrales
    ADD CONSTRAINT configuracion_umbrales_id_dispositivo_fkey FOREIGN KEY (id_dispositivo) REFERENCES indusync.dispositivos(id_dispositivo);


--
-- Name: dispositivos dispositivos_id_empresa_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.dispositivos
    ADD CONSTRAINT dispositivos_id_empresa_fkey FOREIGN KEY (id_empresa) REFERENCES indusync.empresas(id_empresa);


--
-- Name: especificaciones_maquina especificaciones_maquina_id_dispositivo_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.especificaciones_maquina
    ADD CONSTRAINT especificaciones_maquina_id_dispositivo_fkey FOREIGN KEY (id_dispositivo) REFERENCES indusync.dispositivos(id_dispositivo) ON DELETE CASCADE;


--
-- Name: facturas facturas_id_empresa_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.facturas
    ADD CONSTRAINT facturas_id_empresa_fkey FOREIGN KEY (id_empresa) REFERENCES indusync.empresas(id_empresa);


--
-- Name: facturas facturas_id_suscripcion_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.facturas
    ADD CONSTRAINT facturas_id_suscripcion_fkey FOREIGN KEY (id_suscripcion) REFERENCES indusync.suscripciones(id_suscripcion);


--
-- Name: mantenimientos mantenimientos_id_alerta_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.mantenimientos
    ADD CONSTRAINT mantenimientos_id_alerta_fkey FOREIGN KEY (id_alerta) REFERENCES indusync.alertas(id_alerta);


--
-- Name: mantenimientos mantenimientos_id_dispositivo_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.mantenimientos
    ADD CONSTRAINT mantenimientos_id_dispositivo_fkey FOREIGN KEY (id_dispositivo) REFERENCES indusync.dispositivos(id_dispositivo);


--
-- Name: movimientos_inventario movimientos_inventario_id_mantenimiento_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.movimientos_inventario
    ADD CONSTRAINT movimientos_inventario_id_mantenimiento_fkey FOREIGN KEY (id_mantenimiento) REFERENCES indusync.mantenimientos(id_mantenimiento);


--
-- Name: movimientos_inventario movimientos_inventario_id_repuesto_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.movimientos_inventario
    ADD CONSTRAINT movimientos_inventario_id_repuesto_fkey FOREIGN KEY (id_repuesto) REFERENCES indusync.repuestos(id_repuesto);


--
-- Name: repuestos repuestos_id_empresa_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.repuestos
    ADD CONSTRAINT repuestos_id_empresa_fkey FOREIGN KEY (id_empresa) REFERENCES indusync.empresas(id_empresa);


--
-- Name: suscripciones suscripciones_id_empresa_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.suscripciones
    ADD CONSTRAINT suscripciones_id_empresa_fkey FOREIGN KEY (id_empresa) REFERENCES indusync.empresas(id_empresa);


--
-- Name: telemetria telemetria_id_dispositivo_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.telemetria
    ADD CONSTRAINT telemetria_id_dispositivo_fkey FOREIGN KEY (id_dispositivo) REFERENCES indusync.dispositivos(id_dispositivo);


--
-- Name: usuarios usuarios_id_empresa_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.usuarios
    ADD CONSTRAINT usuarios_id_empresa_fkey FOREIGN KEY (id_empresa) REFERENCES indusync.empresas(id_empresa);


--
-- Name: usuarios usuarios_id_rol_fkey; Type: FK CONSTRAINT; Schema: indusync; Owner: postgres
--

ALTER TABLE ONLY indusync.usuarios
    ADD CONSTRAINT usuarios_id_rol_fkey FOREIGN KEY (id_rol) REFERENCES indusync.roles(id_rol);


--
-- Name: alertas; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.alertas ENABLE ROW LEVEL SECURITY;

--
-- Name: configuracion_umbrales; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.configuracion_umbrales ENABLE ROW LEVEL SECURITY;

--
-- Name: dispositivos; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.dispositivos ENABLE ROW LEVEL SECURITY;

--
-- Name: empresas; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.empresas ENABLE ROW LEVEL SECURITY;

--
-- Name: especificaciones_maquina; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.especificaciones_maquina ENABLE ROW LEVEL SECURITY;

--
-- Name: facturas; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.facturas ENABLE ROW LEVEL SECURITY;

--
-- Name: mantenimientos; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.mantenimientos ENABLE ROW LEVEL SECURITY;

--
-- Name: movimientos_inventario; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.movimientos_inventario ENABLE ROW LEVEL SECURITY;

--
-- Name: repuestos; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.repuestos ENABLE ROW LEVEL SECURITY;

--
-- Name: suscripciones; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.suscripciones ENABLE ROW LEVEL SECURITY;

--
-- Name: telemetria; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.telemetria ENABLE ROW LEVEL SECURITY;

--
-- Name: alertas tenant_alertas; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_alertas ON indusync.alertas USING ((EXISTS ( SELECT 1
   FROM indusync.dispositivos d
  WHERE (((d.id_dispositivo)::text = (alertas.id_dispositivo)::text) AND indusync.tenant_ok(d.id_empresa))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM indusync.dispositivos d
  WHERE (((d.id_dispositivo)::text = (alertas.id_dispositivo)::text) AND indusync.tenant_ok(d.id_empresa)))));


--
-- Name: dispositivos tenant_dispositivos; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_dispositivos ON indusync.dispositivos USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));


--
-- Name: empresas tenant_empresas; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_empresas ON indusync.empresas USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));


--
-- Name: especificaciones_maquina tenant_especificaciones; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_especificaciones ON indusync.especificaciones_maquina USING ((EXISTS ( SELECT 1
   FROM indusync.dispositivos d
  WHERE (((d.id_dispositivo)::text = (especificaciones_maquina.id_dispositivo)::text) AND indusync.tenant_ok(d.id_empresa))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM indusync.dispositivos d
  WHERE (((d.id_dispositivo)::text = (especificaciones_maquina.id_dispositivo)::text) AND indusync.tenant_ok(d.id_empresa)))));


--
-- Name: facturas tenant_facturas; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_facturas ON indusync.facturas USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));


--
-- Name: mantenimientos tenant_mantenimientos; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_mantenimientos ON indusync.mantenimientos USING ((EXISTS ( SELECT 1
   FROM indusync.dispositivos d
  WHERE (((d.id_dispositivo)::text = (mantenimientos.id_dispositivo)::text) AND indusync.tenant_ok(d.id_empresa))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM indusync.dispositivos d
  WHERE (((d.id_dispositivo)::text = (mantenimientos.id_dispositivo)::text) AND indusync.tenant_ok(d.id_empresa)))));


--
-- Name: movimientos_inventario tenant_movimientos; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_movimientos ON indusync.movimientos_inventario USING ((EXISTS ( SELECT 1
   FROM indusync.repuestos r
  WHERE ((r.id_repuesto = movimientos_inventario.id_repuesto) AND indusync.tenant_ok(r.id_empresa))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM indusync.repuestos r
  WHERE ((r.id_repuesto = movimientos_inventario.id_repuesto) AND indusync.tenant_ok(r.id_empresa)))));


--
-- Name: repuestos tenant_repuestos; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_repuestos ON indusync.repuestos USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));


--
-- Name: suscripciones tenant_suscripciones; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_suscripciones ON indusync.suscripciones USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));


--
-- Name: telemetria tenant_telemetria; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_telemetria ON indusync.telemetria USING ((EXISTS ( SELECT 1
   FROM indusync.dispositivos d
  WHERE (((d.id_dispositivo)::text = (telemetria.id_dispositivo)::text) AND indusync.tenant_ok(d.id_empresa))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM indusync.dispositivos d
  WHERE (((d.id_dispositivo)::text = (telemetria.id_dispositivo)::text) AND indusync.tenant_ok(d.id_empresa)))));


--
-- Name: configuracion_umbrales tenant_umbrales; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_umbrales ON indusync.configuracion_umbrales USING ((EXISTS ( SELECT 1
   FROM indusync.dispositivos d
  WHERE (((d.id_dispositivo)::text = (configuracion_umbrales.id_dispositivo)::text) AND indusync.tenant_ok(d.id_empresa))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM indusync.dispositivos d
  WHERE (((d.id_dispositivo)::text = (configuracion_umbrales.id_dispositivo)::text) AND indusync.tenant_ok(d.id_empresa)))));


--
-- Name: usuarios tenant_usuarios; Type: POLICY; Schema: indusync; Owner: postgres
--

CREATE POLICY tenant_usuarios ON indusync.usuarios USING (indusync.tenant_ok(id_empresa)) WITH CHECK (indusync.tenant_ok(id_empresa));


--
-- Name: usuarios; Type: ROW SECURITY; Schema: indusync; Owner: postgres
--

ALTER TABLE indusync.usuarios ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA indusync; Type: ACL; Schema: -; Owner: postgres
--

GRANT USAGE ON SCHEMA indusync TO indusync_app;


--
-- Name: TABLE alertas; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.alertas TO indusync_app;


--
-- Name: SEQUENCE alertas_id_alerta_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.alertas_id_alerta_seq TO indusync_app;


--
-- Name: TABLE configuracion_umbrales; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.configuracion_umbrales TO indusync_app;


--
-- Name: SEQUENCE configuracion_umbrales_id_config_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.configuracion_umbrales_id_config_seq TO indusync_app;


--
-- Name: TABLE dispositivos; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.dispositivos TO indusync_app;


--
-- Name: TABLE empresas; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.empresas TO indusync_app;


--
-- Name: SEQUENCE empresas_id_empresa_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.empresas_id_empresa_seq TO indusync_app;


--
-- Name: TABLE especificaciones_maquina; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.especificaciones_maquina TO indusync_app;


--
-- Name: TABLE facturas; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.facturas TO indusync_app;


--
-- Name: SEQUENCE facturas_id_factura_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.facturas_id_factura_seq TO indusync_app;


--
-- Name: TABLE mantenimientos; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.mantenimientos TO indusync_app;


--
-- Name: SEQUENCE mantenimientos_id_mantenimiento_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.mantenimientos_id_mantenimiento_seq TO indusync_app;


--
-- Name: TABLE movimientos_inventario; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.movimientos_inventario TO indusync_app;


--
-- Name: SEQUENCE movimientos_inventario_id_movimiento_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.movimientos_inventario_id_movimiento_seq TO indusync_app;


--
-- Name: TABLE repuestos; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.repuestos TO indusync_app;


--
-- Name: SEQUENCE repuestos_id_repuesto_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.repuestos_id_repuesto_seq TO indusync_app;


--
-- Name: TABLE roles; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.roles TO indusync_app;


--
-- Name: SEQUENCE roles_id_rol_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.roles_id_rol_seq TO indusync_app;


--
-- Name: TABLE suscripciones; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.suscripciones TO indusync_app;


--
-- Name: SEQUENCE suscripciones_id_suscripcion_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.suscripciones_id_suscripcion_seq TO indusync_app;


--
-- Name: TABLE telemetria; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria TO indusync_app;


--
-- Name: SEQUENCE telemetria_id_telemetria_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.telemetria_id_telemetria_seq TO indusync_app;


--
-- Name: TABLE telemetria_2026_07; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2026_07 TO indusync_app;


--
-- Name: TABLE telemetria_2026_08; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2026_08 TO indusync_app;


--
-- Name: TABLE telemetria_2026_09; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2026_09 TO indusync_app;


--
-- Name: TABLE telemetria_2026_10; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2026_10 TO indusync_app;


--
-- Name: TABLE telemetria_2026_11; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2026_11 TO indusync_app;


--
-- Name: TABLE telemetria_2026_12; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2026_12 TO indusync_app;


--
-- Name: TABLE telemetria_2027_01; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2027_01 TO indusync_app;


--
-- Name: TABLE telemetria_2027_02; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2027_02 TO indusync_app;


--
-- Name: TABLE telemetria_2027_03; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2027_03 TO indusync_app;


--
-- Name: TABLE telemetria_2027_04; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2027_04 TO indusync_app;


--
-- Name: TABLE telemetria_2027_05; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2027_05 TO indusync_app;


--
-- Name: TABLE telemetria_2027_06; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2027_06 TO indusync_app;


--
-- Name: TABLE telemetria_2027_07; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2027_07 TO indusync_app;


--
-- Name: TABLE telemetria_2027_08; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2027_08 TO indusync_app;


--
-- Name: TABLE telemetria_2027_09; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_2027_09 TO indusync_app;


--
-- Name: TABLE telemetria_default; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.telemetria_default TO indusync_app;


--
-- Name: TABLE usuarios; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.usuarios TO indusync_app;


--
-- Name: SEQUENCE usuarios_id_usuario_seq; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,USAGE ON SEQUENCE indusync.usuarios_id_usuario_seq TO indusync_app;


--
-- Name: TABLE vw_alertas_pendientes; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.vw_alertas_pendientes TO indusync_app;


--
-- Name: TABLE vw_kpis_mantenimiento; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.vw_kpis_mantenimiento TO indusync_app;


--
-- Name: TABLE vw_maquinas_mudas; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.vw_maquinas_mudas TO indusync_app;


--
-- Name: TABLE vw_metricas_dispositivo; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.vw_metricas_dispositivo TO indusync_app;


--
-- Name: TABLE vw_mrr; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.vw_mrr TO indusync_app;


--
-- Name: TABLE vw_ultima_lectura; Type: ACL; Schema: indusync; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE indusync.vw_ultima_lectura TO indusync_app;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: indusync; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA indusync GRANT SELECT,USAGE ON SEQUENCES  TO indusync_app;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: indusync; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA indusync GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES  TO indusync_app;


--
-- PostgreSQL database dump complete
--

\unrestrict ZAxjZVZSyceNg0cL44WbZZeQ1s9b3ZelfavFxUFc2feUHjafOm3iGveGMJauR92

