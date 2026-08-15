/* ============================================================
  Dashboard.jsx — Componente del Panel de Control (INDUSYNC CONNECT)
  Autor: Luis Anderson Tique Pinto
   ============================================================ */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../hooks/useAuth';
import './Dashboard.css';

const API_MANAGE = 'http://localhost:3000';
const API_ANALYTICS = 'http://localhost:8000';

// Serie de ejemplo para la gráfica (cámbiala por telemetría real cuando la expongas)
const SERIE_PRODUCCION = [62, 64, 61, 66, 70, 68, 72];
const SERIE_EFICIENCIA = [78, 80, 79, 82, 84, 86, 88];
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const estadoClase = (estado = '') => {
  const e = String(estado).toUpperCase();
  if (e.includes('ACTIV') || e.includes('ONLINE')) return 'pill activo';
  if (e.includes('MANT')) return 'pill mantenimiento';
  return 'pill inactivo';
};

// Calcula el tiempo transcurrido real a partir de una fecha ISO del backend.
// Antes esto era el string fijo "hace 5 s" en dos lugares del componente.
const timeAgo = (fechaISO) => {
  if (!fechaISO) return '—';
  const segundos = Math.floor((Date.now() - new Date(fechaISO).getTime()) / 1000);
  if (segundos < 0) return 'hace instantes';
  if (segundos < 60) return `hace ${segundos} s`;
  if (segundos < 3600) return `hace ${Math.floor(segundos / 60)} min`;
  if (segundos < 86400) return `hace ${Math.floor(segundos / 3600)} h`;
  return `hace ${Math.floor(segundos / 86400)} d`;
};

// Deja solo la alerta más reciente por dispositivo+tipo. Es un respaldo en
// el frontend: la corrección real va en el backend (indusync_manage), que
// debe actualizar la alerta existente en vez de insertar una nueva cuando
// ya hay una sin resolver del mismo tipo para la misma máquina.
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
  // Forzamos un re-render cada segundo para que timeAgo() se actualice solo,
  // sin necesidad de volver a pedirle datos al backend.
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
        pendingAlerts: alsArr.length, // ya deduplicado, no infla el conteo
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
          // Estos dos deben venir de indusync.vw_kpis_mantenimiento en el
          // backend. Si el endpoint todavía no los expone, quedan en null
          // y la tarjeta lo muestra como "sin datos" en vez de inventar un cero.
          mttr: k.mttr_horas ?? null,
          mtbf: k.mtbf_horas ?? null,
        });
      } catch {
        setKpis(fallback);
      }
      setLoading(false);
    };

    cargar();
    const iv = setInterval(cargar, 5000); // sincronización en tiempo real
    return () => clearInterval(iv);
  }, []);

  const handleLogout = () => {
    if (logout) logout();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const puntos = serie => serie.map((v, i) => `${40 + i * 80},${200 - v * 1.8}`).join(' ');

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

      <main className="content">
        <header className="topbar">
          <div>
            <h2>Panel de Control</h2>
            <p>Monitoreo y sincronización de activos industriales</p>
          </div>
          <div className="topbar-right">
            <span className="badge-sync">● Sincronización activa</span>
            <span className="user-name">{user?.full_name || user?.nombre_usuario || 'Usuario'}</span>
            <button className="btn-logout" onClick={handleLogout}>Cerrar Sesión</button>
          </div>
        </header>

        <section className="kpis">
          <div className="kpi-card"><div className="kpi-icon azul">🖥️</div><div><p>Equipos Conectados</p><h3>{kpis.totalDevices}</h3><small className="up">+{kpis.activeDevices} activos hoy</small></div></div>
          <div className="kpi-card"><div className="kpi-icon verde">⚙️</div><div><p>Disponibilidad de flota</p><h3>{kpis.availability}%</h3><small className="up">últimos 30 días</small></div></div>
          <div className="kpi-card"><div className="kpi-icon naranja">⚠️</div><div><p>Alertas Activas</p><h3>{kpis.pendingAlerts}</h3><small className="down">requieren atención</small></div></div>
          <div className="kpi-card">
            <div className="kpi-icon morado">🛠️</div>
            <div>
              <p>MTTR promedio</p>
              <h3>{kpis.mttr != null ? `${kpis.mttr.toFixed(1)} h` : '—'}</h3>
              <small>{kpis.mttr != null ? 'correctivos cerrados' : 'sin datos suficientes'}</small>
            </div>
          </div>
        </section>

        <section className="grid-2">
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
        </section>

        <section className="card tabla-card">
          <div className="card-head"><h4>Estado de Equipos Conectados</h4><span className="chip">MQTT activo</span></div>
          <table className="tabla">
            <thead>
              <tr><th>Equipo</th><th>Nombre / Ubicación</th><th>Estado</th><th>Temperatura</th><th>Última sincronización</th></tr>
            </thead>
            <tbody>
              {devices.map(d => (
                <tr key={d.id || d.id_maquina}>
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
  );
};

export default Dashboard;