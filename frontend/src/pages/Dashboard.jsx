/* ============================================================
  Dashboard.jsx — Panel de Control INDUSYNC CONNECT
  Autor: Luis Anderson Tique Pinto
  Versión: Con Actualización en Tiempo Real Optimizada
  =========================================================== */

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faSync, faDesktop, faCog, faExclamationTriangle, faTools, faWrench,
  faBell, faChartBar, faThermometerHalf, faSun, faSnowflake,
  faCircle, faInbox, faClock, faMicrochip, faMapMarkerAlt,
  faCheckCircle, faExclamationCircle, faInfoCircle, faServer,
  faArrowUp, faArrowDown, faChartLine
} from '@fortawesome/free-solid-svg-icons';
import './Dashboard.css';

const API_MANAGE = 'http://localhost:3000';
const API_ANALYTICS = 'http://localhost:8000';

const SERIE_PRODUCCION = [62, 64, 61, 66, 70, 68, 72];
const SERIE_EFICIENCIA = [78, 80, 79, 82, 84, 86, 88];
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const estadoClase = (estado = '') => {
  const e = String(estado).toUpperCase();
  if (e.includes('ACTIV') || e.includes('ONLINE')) return 'activo';
  if (e.includes('MANT')) return 'mantenimiento';
  return 'inactivo';
};

const timeAgo = (fechaISO) => {
  if (!fechaISO) return '—';
  const segundos = Math.floor((Date.now() - new Date(fechaISO).getTime()) / 1000);
  if (segundos < 0) return 'hace instantes';
  if (segundos < 60) return `hace ${segundos} s`;
  if (segundos < 3600) return `hace ${Math.floor(segundos / 60)} min`;
  if (segundos < 86400) return `hace ${Math.floor(segundos / 3600)} h`;
  return `hace ${Math.floor(segundos / 86400)} d`;
};

const dedupeAlerts = (lista) => {
  const porClave = new Map();
  lista.forEach((a) => {
    const clave = `${a.id_dispositivo || a.deviceId}-${a.tipo || a.tipo_alerta}`;
    const fecha = new Date(a.fecha || a.timestamp_alerta || 0).getTime();
    const existente = porClave.get(clave);
    if (!existente || fecha > existente._fecha) {
      porClave.set(clave, { ...a, _fecha: fecha });
    }
  });
  return Array.from(porClave.values()).sort((a, b) => b._fecha - a._fecha);
};

/* ---------- Dona Mejorada con Animación ---------- */
const DonutDisponibilidad = ({ valor = 0, animar = false }) => {
  const r = 68, c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, valor));
  const offset = c - (pct / 100) * c;
  const color = pct >= 95 ? '#10b981' : pct >= 85 ? '#f59e0b' : '#ef4444';
  
  return (
    <div className="donut-container">
      <svg viewBox="0 0 180 180" className="donut">
        <defs>
          <linearGradient id="gradDonut" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor={pct >= 95 ? '#34d399' : pct >= 85 ? '#fbbf24' : '#f87171'} />
          </linearGradient>
        </defs>
        <circle cx="90" cy="90" r={r} className="donut-track" />
        <circle
          cx="90" cy="90" r={r}
          stroke="url(#gradDonut)" strokeWidth="14" fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={animar ? offset : 0}
          transform="rotate(-90 90 90)"
          className="donut-value"
          style={{ transition: 'stroke-dashoffset 1s ease-out' }}
        />
      </svg>
      <div className="donut-center">
        <span className="donut-num">{pct.toFixed(1)}%</span>
        <span className="donut-label">disponible</span>
      </div>
    </div>
  );
};

/* ---------- Gauge Mejorado ---------- */
const GaugeSalud = ({ valor = 0, animar = false }) => {
  const pct = Math.max(0, Math.min(100, valor));
  const angle = -90 + (pct / 100) * 180;
  const rad = (angle * Math.PI) / 180;
  const cx = 90, cy = 90, len = 62;
  const needleX = cx + len * Math.cos(rad);
  const needleY = cy + len * Math.sin(rad);
  
  const getColor = () => {
    if (pct >= 80) return '#10b981';
    if (pct >= 50) return '#f59e0b';
    return '#ef4444';
  };

  return (
    <div className="gauge-container">
      <svg viewBox="0 0 180 120" className="gauge">
        <defs>
          <linearGradient id="gradGauge" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>
        <path d="M 20 90 A 70 70 0 0 1 160 90" className="gauge-track" />
        <path d="M 20 90 A 70 70 0 0 1 160 90" className="gauge-fill"
          style={{ 
            stroke: getColor(),
            strokeDasharray: `${(pct / 100) * 220} 220`,
            transition: 'stroke-dasharray 1s ease-out'
          }} 
        />
        <line 
          x1={cx} y1={cy} x2={needleX} y2={needleY} 
          className="gauge-needle"
          style={{ 
            transform: `rotate(${angle}deg)`,
            transformOrigin: `${cx}px ${cy}px`,
            transition: 'transform 1s ease-out'
          }}
        />
        <circle cx={cx} cy={cy} r="6" className="gauge-pivot" />
      </svg>
      <div className="gauge-info">
        <span className="gauge-num">{pct.toFixed(0)}</span>
        <span className="gauge-label">índice de salud</span>
      </div>
      <div className="gauge-legend">
        <span><span className="dot rojo"></span> Crítico</span>
        <span><span className="dot naranja"></span> Atención</span>
        <span><span className="dot verde"></span> Óptimo</span>
      </div>
    </div>
  );
};

/* ---------- Tarjeta KPI Mejorada ---------- */
const KPICard = ({ icon, title, value, subtitle, trend, trendUp, color }) => (
  <div className={`kpi-card kpi-${color}`}>
    <div className={`kpi-icon kpi-icon-${color}`}>{icon}</div>
    <div className="kpi-content">
      <p className="kpi-title">{title}</p>
      <h3 className="kpi-value">{value}</h3>
      <div className="kpi-footer">
        {trend && (
          <span className={`kpi-trend ${trendUp ? 'up' : 'down'}`}>
            <FontAwesomeIcon icon={trendUp ? faArrowUp : faArrowDown} size="xs" /> {trend}
          </span>
        )}
        <small className="kpi-subtitle">{subtitle}</small>
      </div>
    </div>
  </div>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false); // Nuevo estado para refresh silencioso
  const [lastUpdate, setLastUpdate] = useState(new Date()); // Nuevo estado para hora de actualización
  
  const [devices, setDevices] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [kpis, setKpis] = useState({
    totalDevices: 0,
    activeDevices: 0,
    pendingAlerts: 0,
    availability: 0,
    mttr: null,
    mtbf: null,
  });
  const [animarGraficos, setAnimarGraficos] = useState(false);

  // Función centralizada para cargar datos
  const cargarDatos = async (esManual = false) => {
    if (esManual) setIsRefreshing(true);
    
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };

      const [devRes, alertRes] = await Promise.allSettled([
        axios.get(`${API_MANAGE}/api/devices`, { headers }),
        axios.get(`${API_MANAGE}/api/alerts`, { headers })
      ]);

      const devs = devRes.status === 'fulfilled' ? (devRes.value.data?.data || devRes.value.data || []) : [];
      const als = alertRes.status === 'fulfilled' ? (alertRes.value.data?.data || alertRes.value.data || []) : [];
      
      const devsArr = Array.isArray(devs) ? devs : [];
      const alsArrCrudo = Array.isArray(als) ? als : [];
      const alsArr = dedupeAlerts(alsArrCrudo);

      setDevices(devsArr);
      setAlerts(alsArr);

      const activas = devsArr.filter(d => String(d.estado || d.status || '').toUpperCase().includes('ACTIV')).length;
      const fallback = {
        totalDevices: devsArr.length,
        activeDevices: activas,
        pendingAlerts: alsArr.length,
        availability: devsArr.length ? Math.round((activas / devsArr.length) * 100) : 0,
        mttr: null,
        mtbf: null,
      };

      try {
        const kpiRes = await axios.get(`${API_ANALYTICS}/api/kpis`, { headers });
        const k = kpiRes.data?.data || kpiRes.data || {};
        setKpis({
          totalDevices: k.totalDevices ?? fallback.totalDevices,
          activeDevices: k.activeDevices ?? fallback.activeDevices,
          pendingAlerts: k.pendingAlerts ?? fallback.pendingAlerts,
          availability: k.availability ?? fallback.availability,
          mttr: k.mttr_horas ?? null,
          mtbf: k.mtbf_horas ?? null,
        });
      } catch {
        setKpis(fallback);
      }
      
      setLastUpdate(new Date()); // Actualizar la hora
    } catch (error) {
      console.error("❌ Error actualizando dashboard:", error);
    } finally {
      if (esManual) setIsRefreshing(false);
      setLoading(false); // Asegura que el loading inicial se quite
    }
  };

  // Carga inicial y animación
  useEffect(() => {
    cargarDatos();
    const timer = setTimeout(() => setAnimarGraficos(true), 300);
    return () => clearTimeout(timer);
  }, []);

  // Actualización automática cada 10 segundos (más suave que 5s para dashboards)
  useEffect(() => {
    const iv = setInterval(() => cargarDatos(false), 10000);
    return () => clearInterval(iv);
  }, []);

  const puntos = serie => serie.map((v, i) => `${40 + i * 80},${200 - v * 1.8}`).join(' ');

  const saludFlota = useMemo(() => {
    return Math.max(0, Math.min(100, Math.round(
      kpis.availability - (kpis.pendingAlerts * 4)
    )));
  }, [kpis.availability, kpis.pendingAlerts]);

  if (loading) return (
    <div className="cargando-container">
      <div className="cargando-spinner"></div>
      <p>Cargando panel de control...</p>
    </div>
  );

  return (
    <div className="dashboard-container">
      {/* HEADER ESTILO DISPOSITIVOS */}
      <div className="disp-header-card">
        <div className="disp-header-content">
          <div className="disp-header-icon">
            <FontAwesomeIcon icon={faChartLine} />
          </div>
          <div className="disp-header-info">
            <h1>Panel de Control</h1>
            <p>
              Monitoreo y sincronización de activos industriales en tiempo real
              <span className="last-update">
                <FontAwesomeIcon icon={faSync} className={isRefreshing ? 'spinning' : ''} />
                Actualizado: {lastUpdate.toLocaleTimeString()}
              </span>
            </p>
          </div>
          <div className="disp-header-actions">
            <span className="disp-mqtt-badge">
              <span className="mqtt-dot"></span>
              Sincronización activa
            </span>
            <button 
              className="disp-btn-primary" 
              onClick={() => cargarDatos(true)} 
              disabled={isRefreshing}
              title="Actualizar datos manualmente"
            >
              <FontAwesomeIcon icon={faSync} /> {isRefreshing ? 'Actualizando...' : 'Actualizar'}
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <section className="kpis-grid">
        <KPICard 
          icon={<FontAwesomeIcon icon={faDesktop} />} 
          title="Equipos Conectados" 
          value={kpis.totalDevices} 
          subtitle={`${kpis.activeDevices} activos hoy`} 
          trend={`${kpis.activeDevices} nuevos`} 
          trendUp={true} 
          color="azul" 
        />
        <KPICard 
          icon={<FontAwesomeIcon icon={faCog} />} 
          title="Disponibilidad" 
          value={`${kpis.availability}%`} 
          subtitle="últimos 30 días" 
          trend={kpis.availability >= 95 ? 'Excelente' : 'Normal'} 
          trendUp={kpis.availability >= 95} 
          color="verde" 
        />
        <KPICard 
          icon={<FontAwesomeIcon icon={faExclamationTriangle} />} 
          title="Alertas Activas" 
          value={kpis.pendingAlerts} 
          subtitle="requieren atención" 
          trend={kpis.pendingAlerts > 0 ? `${kpis.pendingAlerts} pendientes` : 'Sin alertas'} 
          trendUp={kpis.pendingAlerts === 0} 
          color="naranja" 
        />
        <KPICard 
          icon={<FontAwesomeIcon icon={faTools} />} 
          title="MTTR Promedio" 
          value={kpis.mttr != null ? `${Number(kpis.mttr).toFixed(1)} h` : '—'} 
          subtitle={kpis.mttr != null ? 'tiempo de reparación' : 'sin datos'} 
          color="morado" 
        />
        <KPICard 
          icon={<FontAwesomeIcon icon={faWrench} />} 
          title="MTBF Promedio" 
          value={kpis.mtbf != null ? `${Number(kpis.mtbf).toFixed(0)} h` : '—'} 
          subtitle={kpis.mtbf != null ? 'entre fallas' : 'sin datos'} 
          color="morado" 
        />
      </section>

      {/* Gráficos en UNA SOLA FILA de 3 columnas */}
      <section className="charts-grid">
        <div className="card chart-card">
          <div className="card-head">
            <h4>Disponibilidad de Flota</h4>
            <span className="chip chip-verde">tiempo real</span>
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <DonutDisponibilidad valor={kpis.availability} animar={animarGraficos} />
          </div>
        </div>

        <div className="card chart-card">
          <div className="card-head">
            <h4>Salud de la Flota</h4>
            <span className={`chip ${saludFlota >= 80 ? 'chip-verde' : saludFlota >= 50 ? 'chip-naranja' : 'chip-rojo'}`}>
              {saludFlota >= 80 ? 'ÓPTIMO' : saludFlota >= 50 ? 'ATENCIÓN' : 'CRÍTICO'}
            </span>
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <GaugeSalud valor={saludFlota} animar={animarGraficos} />
          </div>
        </div>

        <div className="card chart-card">
          <div className="card-head">
            <h4>Rendimiento de Línea Productiva</h4>
            <span className="chip">últimos 7 días</span>
          </div>
          <div className="chart-container">
            <svg viewBox="0 0 560 200" className="chart-svg">
              <defs>
                <linearGradient id="gradProd" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[40, 80, 120, 160].map(y => (
                <line key={y} x1="30" y1={y} x2="540" y2={y} className="chart-grid" />
              ))}
              <polyline points={puntos(SERIE_EFICIENCIA)} className="linea eficiencia" style={{ stroke: '#f59e0b', strokeWidth: 3, fill: 'none', strokeDasharray: '5,3' }} />
              <path d={`M ${puntos(SERIE_PRODUCCION)} L 520,200 L 40,200 Z`} fill="url(#gradProd)" />
              <polyline points={puntos(SERIE_PRODUCCION)} className="linea produccion" style={{ stroke: '#3b82f6', strokeWidth: 3, fill: 'none' }} />
              {DIAS.map((d, i) => (
                <text key={d} x={40 + i * 80} y={215} className="chart-label">{d}</text>
              ))}
            </svg>
            <div className="chart-legend">
              <span><span className="dot azul"></span> Producción (unidades/h)</span>
              <span><span className="dot naranja"></span> Eficiencia (%)</span>
            </div>
          </div>
        </div>
      </section>

      {/* Eventos y Estado */}
      <section className="info-grid">
        <div className="card">
          <div className="card-head">
            <h4><FontAwesomeIcon icon={faBell} /> Eventos Recientes</h4>
            <span className="chip chip-pulse">tiempo real</span>
          </div>
          <ul className="eventos-list">
            {(alerts.length ? alerts : [{ tipo: 'Sincronización activa', severidad: 'INFO', descripcion: 'Sistema operativo normal' }])
              .slice(0, 5)
              .map((a, i) => {
                const severity = String(a.severidad || '').toUpperCase();
                const iconClass = severity.includes('CRIT') ? 'rojo' : severity.includes('ALTA') ? 'naranja' : 'azul';
                const icon = severity.includes('CRIT') ? faExclamationCircle : severity.includes('ALTA') ? faExclamationTriangle : faInfoCircle;
                
                return (
                  <li key={a.id || i} className="evento-item">
                    <span className={`evento-icon ${iconClass}`}>
                      <FontAwesomeIcon icon={icon} />
                    </span>
                    <div className="evento-content">
                      <p className="evento-title">{a.descripcion || a.mensaje || a.tipo || 'Evento de sistema'}</p>
                      <small className="evento-time"><FontAwesomeIcon icon={faClock} size="xs" /> {timeAgo(a.fecha || a.timestamp_alerta)}</small>
                    </div>
                  </li>
                );
              })}
          </ul>
        </div>

        <div className="card">
          <div className="card-head">
            <h4><FontAwesomeIcon icon={faChartBar} /> Estado de Equipos</h4>
            <span className="chip">{devices.length} dispositivos</span>
          </div>
          <div className="mini-bars">
            {devices.slice(0, 6).map((d) => {
              const temp = d.temperatura != null ? Number(d.temperatura) : 0;
              const pct = Math.max(4, Math.min(100, Math.round((temp / 130) * 100)));
              const color = temp >= 90 ? 'rojo' : temp >= 60 ? 'naranja' : 'azul';
              return (
                <div className="mini-bar-row" key={d.id || d.id_maquina}>
                  <span className="mini-bar-label">{d.codigo || `ESP-${(d.id || 0).toString().padStart(3, '0')}`}</span>
                  <div className="mini-bar-track">
                    <div className={`mini-bar-fill ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="mini-bar-value">{temp ? `${temp}°C` : '--'}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tabla de Equipos Conectados - MEJORADA */}
      <section className="equipos-table-card">
        <div className="table-header">
          <h3><FontAwesomeIcon icon={faDesktop} /> Estado de Equipos Conectados</h3>
          <span className="mqtt-badge"><FontAwesomeIcon icon={faServer} /> MQTT Activo</span>
        </div>
        
        <div className="table-responsive">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Equipo</th>
                <th>Nombre / Ubicación</th>
                <th>Estado</th>
                <th>Temperatura</th>
                <th>Última Sincronización</th>
              </tr>
            </thead>
            <tbody>
              {devices.map(d => {
                const temp = d.temperatura != null ? Number(d.temperatura) : 0;
                const tempClass = temp >= 90 ? 'temp-alta' : temp >= 60 ? 'temp-media' : 'temp-normal';
                const tempIcon = temp >= 90 ? faThermometerHalf : temp >= 60 ? faSun : faSnowflake;
                const estado = estadoClase(d.estado || d.status);
                
                return (
                  <tr 
                    key={d.id || d.id_maquina}
                    onClick={() => navigate(`/maquinas/${d.codigo || d.id}`)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>
                      <div className="equipo-cell">
                        <span className="equipo-code"><FontAwesomeIcon icon={faMicrochip} /> {d.codigo || `ESP-${(d.id || 0).toString().padStart(3, '0')}`}</span>
                        <span className="equipo-id">ID: {d.id_dispositivo || d.id}</span>
                      </div>
                    </td>
                    <td>
                      <div className="ubicacion-cell">
                        <span className="ubicacion-nombre">{d.nombre || d.name || 'Sin nombre'}</span>
                        {d.ubicacion && <span className="ubicacion-detalles"><FontAwesomeIcon icon={faMapMarkerAlt} size="xs" /> {d.ubicacion}</span>}
                      </div>
                    </td>
                    <td>
                      <span className={`estado-badge ${estado}`}>
                        <FontAwesomeIcon icon={estado === 'activo' ? faCheckCircle : estado === 'mantenimiento' ? faTools : faCircle} size="xs" /> 
                        {String(d.estado || d.status || '—').toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <span className={`temp-cell ${tempClass}`}>
                        <FontAwesomeIcon icon={tempIcon} size="sm" />
                        {temp ? `${temp}°C` : '--'}
                      </span>
                    </td>
                    <td>
                      <span className="time-cell">
                        <FontAwesomeIcon icon={faClock} size="sm" />
                        {timeAgo(d.ultima_conexion || d.ultimaConexion)}
                      </span>
                    </td>
                  </tr>
                );
              })}
              
              {devices.length === 0 && (
                <tr>
                  <td colSpan="5">
                    <div className="empty-state">
                      <div className="empty-state-icon"><FontAwesomeIcon icon={faInbox} size="3x" /></div>
                      <p>No hay equipos conectados actualmente</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;