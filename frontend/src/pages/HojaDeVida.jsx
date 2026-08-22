/* ============================================================
  HojaDeVida.jsx — Asset Profile real de cada máquina
  Autor: Luis Anderson Tique Pinto
  Esta página muestra el perfil completo de un activo industrial:
  KPIs de confiabilidad (MTBF/MTTR/Disponibilidad), telemetría en vivo
  e historiales de mantenimientos y alertas. Todo alimentado por un solo
  endpoint que une ficha del equipo + vistas SQL de verdad operacional.
  ============================================================ */
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './Dashboard.css';   // reutiliza kpis, tarjetas y tablas
import './HojaDeVida.css';  // estilos propios de esta página

const API_MANAGE = 'http://localhost:3000';
const API_ANALYTICS = 'http://localhost:8000';

// Calcula tiempo transcurrido desde una fecha ISO (para "hace X s/min/h")
const timeAgo = (fechaISO) => {
  if (!fechaISO) return '—';
  const s = Math.floor((Date.now() - new Date(fechaISO).getTime()) / 1000);
  if (s < 0) return 'hace instantes';
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
};

const HojaDeVida = () => {
  const { id } = useParams();           // id del equipo desde la URL
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  
  // Estados para el modal de Nueva OT
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    tipo_mantenimiento: 'CORRECTIVO',
    tecnico_responsable: '',
    descripcion_trabajo: ''
  });
  const [loading, setLoading] = useState(false);

  // Carga los datos del endpoint /api/devices/:id al montar o cambiar de equipo
  useEffect(() => {
    cargarDatos();
  }, [id]);
  
  // Función para recargar datos después de crear/avanzar OT
  const cargarDatos = () => {
    const token = localStorage.getItem('token');
    axios.get(`${API_MANAGE}/api/devices/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => setData(r.data.data))
      .catch((err) => {
        console.error('Error cargando dispositivo:', err.response?.status, err.response?.data || err.message);
        setData(null);
      });
  };

  // Maneja cambios en el formulario
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Crea una nueva OT
  const handleCrearOT = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    const token = localStorage.getItem('token');
    try {
      await axios.post(
        `${API_MANAGE}/api/mantenimientos`,
        {
          id_dispositivo: id, // Envía el ID completo como string (ej: "ESP32-001")
          ...formData
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      // Cierra modal, limpia formulario y recarga datos
      setShowModal(false);
      setFormData({ tipo_mantenimiento: 'CORRECTIVO', tecnico_responsable: '', descripcion_trabajo: '' });
      cargarDatos();
    } catch (error) {
      console.error('Error al crear OT:', error);
      alert('Error al crear la orden de trabajo');
    } finally {
      setLoading(false);
    }
  };

  // Avanza el estado de una OT
  const handleAvanzarOT = async (otId) => {
    if (!window.confirm('¿Avanzar el estado de esta orden de trabajo?')) return;
    
    const token = localStorage.getItem('token');
    try {
      await axios.patch(
        `${API_MANAGE}/api/mantenimientos/${otId}/avanzar`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      cargarDatos();
    } catch (error) {
      console.error('Error al avanzar OT:', error);
      alert('Error al avanzar la orden de trabajo');
    }
  };

  if (!data) return <div className="cargando">Cargando hoja de vida…</div>;

  const { equipo, kpis, mantenimientos, alertas } = data;

  return (
    <div className="dash">
      <main className="content hv-contenido">

        {/* ===== ENCABEZADO: identidad del activo ===== */}
        <div className="card hv-encabezado">
          <div className="hv-icono">🚛</div>
          <div className="hv-datos">
            <h2 className="hv-titulo">{equipo.nombre}</h2>
            <p className="hv-subtitulo">{equipo.codigo} · {equipo.ubicacion}</p>
          <span className={String(equipo.estado).toUpperCase().includes('ACTIV') ? 'pill activo' : 'pill inactivo'}>
              {String(equipo.estado || '—').toUpperCase()}
            </span>
          </div>
          <button className="btn-logout" onClick={() => navigate('/dashboard')}>← Volver</button>
        </div>

        {/* ===== KPIs DE CONFIABILIDAD (MTBF/MTTR/Disponibilidad/OTs) =====
            Estos valores vienen de vw_kpis_mantenimiento filtrada por id_dispositivo.
            Cada tarjeta muestra el valor con su unidad correcta y fallback a '—' si no hay datos. */}
        <section className="kpis hv-seccion">
          <div className="kpi-card"><div className="kpi-icon morado">🔧</div><div>
            <p>MTBF</p>
            <h3>{kpis?.mtbf_horas != null ? `${Number(kpis.mtbf_horas).toFixed(0)} h` : '—'}</h3>
            <small>tiempo medio entre fallas</small></div></div>
          
          <div className="kpi-card"><div className="kpi-icon morado">🛠️</div><div>
            <p>MTTR</p>
            <h3>{kpis?.mttr_horas != null ? `${Number(kpis.mttr_horas).toFixed(1)} h` : '—'}</h3>
            <small>tiempo medio de reparación</small></div></div>
          
          <div className="kpi-card"><div className="kpi-icon verde">⚙️</div><div>
            <p>Disponibilidad 90d</p>
            <h3>{kpis?.disponibilidad_90d != null ? `${Number(kpis.disponibilidad_90d).toFixed(1)}%` : '—'}</h3>
            <small>ventana móvil</small></div></div>
          
          <div className="kpi-card"><div className="kpi-icon naranja">📋</div><div>
            <p>OTs abiertas</p>
            <h3>{kpis?.ot_abiertas ?? 0}</h3>
            <small>órdenes de trabajo</small></div></div>
        </section>

        {/* ===== ÚLTIMA LECTURA REAL (telemetría en vivo desde vw_ultima_lectura) =====
            Muestra los valores más recientes de cada sensor con tiempo relativo.
            Los decimales se uniforman: 1 decimal para °C y g, 0 decimales para Bar. */}
        <section className="kpis hv-seccion">
          <div className="kpi-card"><div className="kpi-icon azul">🌡️</div><div>
            <p>Temperatura</p>
            <h3>{equipo.temperatura != null ? `${Number(equipo.temperatura).toFixed(1)}°C` : '--'}</h3>
            <small>{timeAgo(equipo.ultima_lectura)}</small></div></div>
          
          <div className="kpi-card"><div className="kpi-icon azul">🔵</div><div>
            <p>Presión</p>
            <h3>{equipo.presion != null ? `${Number(equipo.presion).toFixed(0)} Bar` : '--'}</h3>
            <small>{timeAgo(equipo.ultima_lectura)}</small></div></div>
          
          <div className="kpi-card"><div className="kpi-icon azul">📳</div><div>
            <p>Vibración</p>
            <h3>{equipo.vibracion != null ? `${Number(equipo.vibracion).toFixed(2)} g` : '--'}</h3>
            <small>{timeAgo(equipo.ultima_lectura)}</small></div></div>
          
          <div className="kpi-card hv-kpi-compacto"><div className="kpi-icon verde">📡</div><div>
            <p>Última conexión</p>
            <h3>{timeAgo(equipo.ultima_conexion)}</h3>
            <small>instalada: {equipo.fecha_instalacion ? new Date(equipo.fecha_instalacion).toLocaleDateString() : '—'}</small></div></div>
        </section>

        {/* ===== HISTORIAL DE MANTENIMIENTOS (OTs) =====
            Últimos 10 registros de la tabla mantenimientos para este equipo.
            Incluye botón para avanzar estado y botón para crear nueva OT. */}
        <section className="card tabla-card hv-seccion">
          <div className="card-head">
            <h4>Historial de Mantenimientos</h4>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span className="chip">últimos 10</span>
              <button 
                className="btn-primary" 
                onClick={() => setShowModal(true)}
                style={{ padding: '6px 12px', fontSize: '13px' }}
              >
                + Nueva OT
              </button>
            </div>
          </div>
          <table className="tabla">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Fecha</th>
                <th>Técnico</th>
                <th>Descripción</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {mantenimientos.map((m, i) => (
                <tr key={i}>
                  <td>{m.tipo || m.tipo_mantenimiento || '—'}</td>
                  <td>
                    <span className={`pill ${m.estado === 'CERRADA' ? 'inactivo' : m.estado === 'EN_PROGRESO' ? 'naranja' : 'activo'}`}>
                      {m.estado || '—'}
                    </span>
                  </td>
                  <td>{m.fecha_inicio ? new Date(m.fecha_inicio).toLocaleDateString() : '—'}</td>
                  <td>{m.tecnico_responsable || '—'}</td>
                  <td>{m.descripcion || m.descripcion_trabajo || m.detalle || '—'}</td>
                  <td>
                    {m.estado !== 'CERRADA' && (
                      <button 
                        className="btn-primary"
                        onClick={() => handleAvanzarOT(m.id_mantenimiento)}
                        style={{ padding: '4px 8px', fontSize: '12px' }}
                      >
                        Avanzar →
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!mantenimientos.length && <tr><td colSpan="6">Sin mantenimientos registrados</td></tr>}
            </tbody>
          </table>
        </section>

        {/* ===== HISTORIAL DE ALERTAS =====
            Últimas 10 alertas generadas para este equipo (abiertas y resueltas). */}
        <section className="card tabla-card hv-seccion">
          <div className="card-head"><h4>Historial de Alertas</h4><span className="chip">últimas 10</span></div>
          <table className="tabla">
            <thead><tr><th>Tipo</th><th>Valor</th><th>Severidad</th><th>Descripción</th><th>Cuándo</th></tr></thead>
            <tbody>
              {alertas.map((a, i) => (
                <tr key={i}>
                  <td>{a.tipo_alerta || a.tipo || '—'}</td>
                  <td>{a.valor_lectura ?? '—'}</td>
                  <td>{a.severidad || '—'}</td>
                  <td>{a.descripcion || '—'}</td>
                  <td>{timeAgo(a.fecha || a.timestamp_alerta)}</td>
                </tr>
              ))}
              {!alertas.length && <tr><td colSpan="5">Sin alertas registradas</td></tr>}
            </tbody>
          </table>
        </section>

      </main>

      {/* ===== MODAL: Nueva OT ===== */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Crear Nueva Orden de Trabajo</h3>
              <button className="btn-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleCrearOT}>
              <div className="form-group">
                <label>Tipo de Mantenimiento</label>
                <select 
                  name="tipo_mantenimiento" 
                  value={formData.tipo_mantenimiento}
                  onChange={handleInputChange}
                  required
                >
                  <option value="CORRECTIVO">Correctivo</option>
                  <option value="PREVENTIVO">Preventivo</option>
                  <option value="PREDICTIVO">Predictivo</option>
                </select>
              </div>
              
              <div className="form-group">
                <label>Técnico Responsable</label>
                <input 
                  type="text"
                  name="tecnico_responsable"
                  value={formData.tecnico_responsable}
                  onChange={handleInputChange}
                  placeholder="Nombre del técnico"
                  required
                />
              </div>
              
              <div className="form-group">
                <label>Descripción del Trabajo</label>
                <textarea 
                  name="descripcion_trabajo"
                  value={formData.descripcion_trabajo}
                  onChange={handleInputChange}
                  placeholder="Describa el trabajo a realizar..."
                  rows="4"
                  required
                />
              </div>
              
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? 'Creando...' : 'Crear OT'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HojaDeVida;