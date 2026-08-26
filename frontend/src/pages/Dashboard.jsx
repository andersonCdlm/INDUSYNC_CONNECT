/* ============================================================
  Dashboard.jsx — Componente del Panel de Control (INDUSYNC CONNECT)
  Autor: Luis Anderson Tique Pinto
  Rediseño visual: dona de disponibilidad, gauge de salud de flota,
  tarjetas con icono circular de color — inspirado en dashboards SaaS
  modernos, manteniendo SVG puro (sin nuevas dependencias).
  ============================================================ */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../hooks/useAuth';
import Header from '../components/Header';
import './Dashboard.css';

const API_MANAGE = 'http://localhost:3000';
const API_ANALYTICS = 'http://localhost:8000';

const SERIE_PRODUCCION = [62, 64, 61, 66, 70, 68, 72];
const SERIE_EFICIENCIA = [78, 80, 79, 82, 84, 86, 88];
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const estadoClase = (estado = '') => {
  const e = String(estado).toUpperCase();
  if (e.includes('ACTIV') || e.includes('ONLINE')) return 'pill activo';
  if (e.includes('MANT')) return 'pill mantenimiento';
  return 'pill inactivo';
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

/* ---------- Dona (ring chart) de disponibilidad, en SVG puro ---------- */
const DonutDisponibilidad = ({ valor = 0 }) => {
  const r = 68, c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, valor));
  const offset = c - (pct / 100) * c;
  const color = pct >= 95 ? 'var(--ok)' : pct >= 85 ? 'var(--warn)' : 'var(--danger)';
  return (
    <svg viewBox="0 0 180 180" className="donut">
      <circle cx="90" cy="90" r={r} className="donut-track" />
      <circle
        cx="90" cy="90" r={r}
        stroke={color} strokeWidth="14" fill="none" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={offset}
        transform="rotate(-90 90 90)" className="donut-value"
      />
      <text x="90" y="84" textAnchor="middle" className="donut-num">{pct}%</text>
      <text x="90" y="106" textAnchor="middle" className="donut-label">disponible</text>
    </svg>
  );
};

/* ---------- Gauge semicircular de salud general de la flota ---------- */
const GaugeSalud = ({ valor = 0 }) => {
  const pct = Math.max(0, Math.min(100, valor));
  const angle = -90 + (pct / 100) * 180; // -90..90
  const rad = (angle * Math.PI) / 180;
  const cx = 90, cy = 90, len = 62;
  const needleX = cx + len * Math.cos(rad);
  const needleY = cy + len * Math.sin(rad);
  return (
    <svg viewBox="0 0 180 110" className="gauge">
      <path d="M 20 90 A 70 70 0 0 1 160 90" className="gauge-track" />
      <path d="M 20 90 A 70 70 0 0 1 160 90" className="gauge-fill"
        style={{ strokeDasharray: `${(pct / 100) * 220} 220` }} />
      <line x1={cx} y1={cy} x2={needleX} y2={needleY} className="gauge-needle" />
      <circle cx={cx} cy={cy} r="5" className="gauge-pivot" />
      <text x="90" y="100" textAnchor="middle" className="gauge-num">{pct}</text>
    </svg>
  );
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [loading, setLoading] = useState(true);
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
  const [, setTick] = useState(0);

  useEffect(() => {
    const reloj = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(reloj);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };

    const cargar = async () => {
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
      setLoading(false);
    };

    cargar();
    const iv = setInterval(cargar, 5000);
    return () => clearInterval(iv);
  }, []);

  const handleLogout = () => {
    if (logout) logout();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const puntos = serie => serie.map((v, i) => `${40 + i * 80},${200 - v * 1.8}`).join(' ');

  // Salud de flota: promedio ponderado simple de disponibilidad y ausencia de alertas
  const saludFlota = Math.max(0, Math.min(100, Math.round(
    kpis.availability - (kpis.pendingAlerts * 4)
  )));

  if (loading) return <div className="cargando">Cargando panel…</div>;

  return (
    <div className="dash">
      <aside className="sidebar">
        <div className="logo">
          <h1>INDUSYNC</h1>
          <span>CONNECT</span>
        </div>
        <nav>
          <a className="nav-item activo">📊 Dashboard</a>
          <a className="nav-item">🖥️ Dispositivos</a>
          <a className="nav-item">📈 Analytics</a>
          <a className="nav-item">🔔 Alertas</a>
          <a className="nav-item">⚙️ Configuración</a>
        </nav>
        <div className="sidebar-footer">
          Sincronización en tiempo real<br />v2.4.1 · Industrial IoT
        </div>
      </aside>

      <div className="main-wrap">
        <Header user={user} onLogout={handleLogout} />

        <main className="content">
          <div className="page-title">
            <h2>Panel de Control</h2>
            <p>Monitoreo y sincronización de activos industriales</p>
          </div>

        {/* KPI cards estilo mockup: icono circular de color + cifra grande */}
        <section className="kpis">
          <div className="kpi-card"><div className="kpi-icon azul">🖥️</div><div><p>Equipos Conectados</p><h3>{kpis.totalDevices}</h3><small className="up">+{kpis.activeDevices} activos hoy</small></div></div>
          <div className="kpi-card"><div className="kpi-icon verde">⚙️</div><div><p>Disponibilidad de flota</p><h3>{kpis.availability}%</h3><small className="up">últimos 30 días</small></div></div>
          <div className="kpi-card"><div className="kpi-icon naranja">⚠️</div><div><p>Alertas Activas</p><h3>{kpis.pendingAlerts}</h3><small className="down">requieren atención</small></div></div>
          <div className="kpi-card">
            <div className="kpi-icon morado">🛠️</div>
            <div>
              <p>MTTR promedio</p>
              <h3>{kpis.mttr != null ? `${Number(kpis.mttr).toFixed(1)} h` : '—'}</h3>
              <small>{kpis.mttr != null ? 'correctivos cerrados' : 'sin datos suficientes'}</small>
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon morado">🔧</div>
            <div>
              <p>MTBF promedio</p>
              <h3>{kpis.mtbf != null ? `${Number(kpis.mtbf).toFixed(0)} h` : '—'}</h3>
              <small>{kpis.mtbf != null ? 'tiempo medio entre fallas' : 'sin datos suficientes'}</small>
            </div>
          </div>
        </section>

        {/* Fila nueva: dona de disponibilidad + gauge de salud + línea productiva */}
        <section className="grid-3">
          <div className="card card-center">
            <div className="card-head"><h4>Disponibilidad</h4><span className="chip">flota</span></div>
            <DonutDisponibilidad valor={kpis.availability} />
          </div>

          <div className="card card-center">
            <div className="card-head"><h4>Salud de la Flota</h4><span className="chip">índice</span></div>
            <GaugeSalud valor={saludFlota} />
            <div className="gauge-legend">
              <span><i className="dot rojo" /> Crítico</span>
              <span><i className="dot naranja" /> Atención</span>
              <span><i className="dot verde" /> Óptimo</span>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h4>Rendimiento línea productiva</h4><span className="chip">últimos 7 días</span></div>
            <svg viewBox="0 0 560 220" className="chart">
              {[40, 80, 120, 160, 200].map(y => <line key={y} x1="30" y1={y} x2="540" y2={y} className="chart-grid" />)}
              <polyline points={puntos(SERIE_EFICIENCIA)} className="linea eficiencia" />
              <polyline points={puntos(SERIE_PRODUCCION)} className="linea produccion" />
              {DIAS.map((d, i) => <text key={d} x={40 + i * 80} y={215} className="chart-label">{d}</text>)}
            </svg>
            <div className="leyenda">
              <span><i className="dot azul" /> Producción (unidades/h)</span>
              <span><i className="dot naranja" /> Eficiencia (%)</span>
            </div>
          </div>
        </section>

        <section className="grid-2">
          <div className="card">
            <div className="card-head"><h4>Eventos Recientes</h4><span className="chip">tiempo real</span></div>
            <ul className="eventos">
              {(alerts.length ? alerts : [{ tipo: 'Sincronización de datos', severidad: 'INFO' }]).slice(0, 5).map((a, i) => (
                <li key={a.id || i}>
                  <span className={`evento-icon ${String(a.severidad || '').toUpperCase().includes('CRIT') ? 'rojo' : String(a.severidad || '').toUpperCase().includes('ALTA') ? 'naranja' : 'azul'}`}>🔔</span>
                  <div><p>{a.descripcion || a.mensaje || a.tipo || 'Evento de flota'}</p><small>{timeAgo(a.fecha || a.timestamp_alerta)}</small></div>
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <div className="card-head"><h4>Estado de Equipos</h4><span className="chip">resumen</span></div>
            <div className="mini-bars">
              {devices.slice(0, 6).map((d) => {
                const temp = d.temperatura != null ? Number(d.temperatura) : 0;
                const pct = Math.max(4, Math.min(100, Math.round((temp / 130) * 100)));
                const color = temp >= 90 ? 'rojo' : temp >= 60 ? 'naranja' : 'azul';
                return (
                  <div className="mini-bar-row" key={d.id || d.id_maquina}>
                    <span className="mini-bar-label">{d.codigo || `M-${d.id}`}</span>
                    <div className="mini-bar-track"><div className={`mini-bar-fill ${color}`} style={{ width: `${pct}%` }} /></div>
                    <span className="mini-bar-value">{temp ? `${temp}°C` : '--'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="card tabla-card">
          <div className="card-head"><h4>Estado de Equipos Conectados</h4><span className="chip">MQTT activo</span></div>
          <table className="tabla">
            <thead>
              <tr><th>Equipo</th><th>Nombre / Ubicación</th><th>Estado</th><th>Temperatura</th><th>Última sincronización</th></tr>
            </thead>
            <tbody>
              {devices.map(d => (
                <tr key={d.id || d.id_maquina}
                    onClick={() => navigate(`/maquinas/${d.codigo || d.id}`)}
                    style={{ cursor: 'pointer' }}>
                  <td><strong>{d.codigo || `M-${d.id || d.id_maquina}`}</strong></td>
                  <td>{d.nombre || d.name}{d.ubicacion ? ` · ${d.ubicacion}` : ''}</td>
                  <td><span className={estadoClase(d.estado || d.status)}>{String(d.estado || d.status || '—').toUpperCase()}</span></td>
                  <td>{d.temperatura != null ? `${d.temperatura}°C` : '--'}</td>
                  <td>{timeAgo(d.ultima_conexion || d.ultimaConexion)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        </main>
      </div>
    </div>
  );
};

export default Dashboard;