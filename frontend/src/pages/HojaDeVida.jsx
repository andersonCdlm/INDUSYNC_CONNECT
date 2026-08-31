/* ============================================================
  HojaDeVida.jsx
  Autor: Luis Anderson Tique Pinto
  ============================================================ */
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './Dashboard.css';
import './HojaDeVida.css';

const API_MANAGE = 'http://localhost:3000';

const timeAgo = (fechaISO) => {
  if (!fechaISO) return '—';
  const s = Math.floor((Date.now() - new Date(fechaISO).getTime()) / 1000);
  if (s < 0) return 'hace instantes';
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
};

// Componente de Paginación reutilizable
const Pagination = ({ currentPage, totalPages, onPageChange, itemsPerPage, onItemsPerPageChange, totalItems }) => {
  const getPages = () => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    
    if (end - start < maxVisible - 1) {
      start = Math.max(1, end - maxVisible + 1);
    }
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };

  return (
    <div className="pagination-container">
      <div className="pagination-info">
        <span>Mostrando {Math.min((currentPage - 1) * itemsPerPage + 1, totalItems)} - {Math.min(currentPage * itemsPerPage, totalItems)} de {totalItems} registros</span>
      </div>
      
      <div className="pagination-controls">
        <div className="items-per-page">
          <label>Registros por página:</label>
          <select 
            value={itemsPerPage} 
            onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
            className="items-select"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
        
        <div className="pagination-buttons">
          <button 
            className="page-btn" 
            onClick={() => onPageChange(1)}
            disabled={currentPage === 1}
            title="Primera página"
          >
            «
          </button>
          <button 
            className="page-btn" 
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            title="Página anterior"
          >
            ‹
          </button>
          
          {getPages().map(page => (
            <button
              key={page}
              className={`page-btn ${currentPage === page ? 'active' : ''}`}
              onClick={() => onPageChange(page)}
            >
              {page}
            </button>
          ))}
          
          <button 
            className="page-btn" 
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            title="Página siguiente"
          >
            ›
          </button>
          <button 
            className="page-btn" 
            onClick={() => onPageChange(totalPages)}
            disabled={currentPage === totalPages}
            title="Última página"
          >
            »
          </button>
        </div>
      </div>
    </div>
  );
};

const HojaDeVida = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState({
    tipo_mantenimiento: 'CORRECTIVO',
    tecnico_responsable: '',
    descripcion_trabajo: ''
  });
  const [loading, setLoading] = useState(false);
  
  // Estados para búsqueda y filtros
  const [busquedaMantenimientos, setBusquedaMantenimientos] = useState('');
  const [filtroEstadoMantenimiento, setFiltroEstadoMantenimiento] = useState('TODOS');
  const [busquedaAlertas, setBusquedaAlertas] = useState('');
  const [filtroSeveridad, setFiltroSeveridad] = useState('TODAS');
  
  // Estados de paginación
  const [pageMantenimientos, setPageMantenimientos] = useState(1);
  const [itemsPerMantenimiento, setItemsPerMantenimiento] = useState(5);
  const [pageAlertas, setPageAlertas] = useState(1);
  const [itemsPerAlerta, setItemsPerAlerta] = useState(5);

  useEffect(() => {
    cargarDatos();
  }, [id]);

  const cargarDatos = () => {
    const token = localStorage.getItem('token');
    axios.get(`${API_MANAGE}/api/devices/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => setData(r.data.data))
      .catch((err) => {
        console.error('Error cargando dispositivo:', err);
        setData(null);
      });
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCrearOT = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    const token = localStorage.getItem('token');
    try {
      await axios.post(
        `${API_MANAGE}/api/mantenimientos`,
        { id_dispositivo: id, ...formData },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      setShowModal(false);
      setEditMode(false);
      setFormData({ tipo_mantenimiento: 'CORRECTIVO', tecnico_responsable: '', descripcion_trabajo: '' });
      cargarDatos();
    } catch (error) {
      console.error('Error al crear OT:', error);
      alert('Error al crear la orden de trabajo');
    } finally {
      setLoading(false);
    }
  };

  const handleEditarOT = (ot) => {
    setEditMode(true);
    setFormData({
      tipo_mantenimiento: ot.tipo_mantenimiento || 'CORRECTIVO',
      tecnico_responsable: ot.tecnico_responsable || '',
      descripcion_trabajo: ot.descripcion || ot.descripcion_trabajo || ''
    });
    setShowModal(true);
  };

  const handleActualizarOT = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    const token = localStorage.getItem('token');
    try {
      const otAEditar = data.mantenimientos.find(m => 
        m.tecnico_responsable === formData.tecnico_responsable && 
        m.fecha_inicio
      );
      
      if (otAEditar) {
        await axios.patch(
          `${API_MANAGE}/api/mantenimientos/${otAEditar.id_mantenimiento}`,
          formData,
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
      
      setShowModal(false);
      setEditMode(false);
      setFormData({ tipo_mantenimiento: 'CORRECTIVO', tecnico_responsable: '', descripcion_trabajo: '' });
      cargarDatos();
    } catch (error) {
      console.error('Error al actualizar OT:', error);
      alert('Error al actualizar la orden de trabajo');
    } finally {
      setLoading(false);
    }
  };

  const handleEliminarOT = async (otId) => {
    if (!window.confirm('¿Está seguro de eliminar esta orden de trabajo?')) return;
    
    const token = localStorage.getItem('token');
    try {
      await axios.delete(
        `${API_MANAGE}/api/mantenimientos/${otId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      cargarDatos();
    } catch (error) {
      console.error('Error al eliminar OT:', error);
      alert('Error al eliminar la orden de trabajo');
    }
  };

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

  // Filtrar mantenimientos
  const mantenimientosFiltrados = useMemo(() => {
    if (!data?.mantenimientos) return [];
    
    return data.mantenimientos.filter(m => {
      const coincideBusqueda = 
        m.tipo?.toLowerCase().includes(busquedaMantenimientos.toLowerCase()) ||
        m.tecnico_responsable?.toLowerCase().includes(busquedaMantenimientos.toLowerCase()) ||
        m.descripcion?.toLowerCase().includes(busquedaMantenimientos.toLowerCase());
      
      const coincideEstado = 
        filtroEstadoMantenimiento === 'TODOS' || 
        m.estado === filtroEstadoMantenimiento;
      
      return coincideBusqueda && coincideEstado;
    });
  }, [data?.mantenimientos, busquedaMantenimientos, filtroEstadoMantenimiento]);

  // Paginar mantenimientos
  const mantenimientosPaginados = useMemo(() => {
    const startIndex = (pageMantenimientos - 1) * itemsPerMantenimiento;
    return mantenimientosFiltrados.slice(startIndex, startIndex + itemsPerMantenimiento);
  }, [mantenimientosFiltrados, pageMantenimientos, itemsPerMantenimiento]);

  const totalPagesMantenimientos = Math.ceil(mantenimientosFiltrados.length / itemsPerMantenimiento);

  // Filtrar alertas
  const alertasFiltradas = useMemo(() => {
    if (!data?.alertas) return [];
    
    return data.alertas.filter(a => {
      const coincideBusqueda = 
        a.tipo_alerta?.toLowerCase().includes(busquedaAlertas.toLowerCase()) ||
        a.descripcion?.toLowerCase().includes(busquedaAlertas.toLowerCase());
      
      const coincideSeveridad = 
        filtroSeveridad === 'TODAS' || 
        a.severidad === filtroSeveridad;
      
      return coincideBusqueda && coincideSeveridad;
    });
  }, [data?.alertas, busquedaAlertas, filtroSeveridad]);

  // Paginar alertas
  const alertasPaginadas = useMemo(() => {
    const startIndex = (pageAlertas - 1) * itemsPerAlerta;
    return alertasFiltradas.slice(startIndex, startIndex + itemsPerAlerta);
  }, [alertasFiltradas, pageAlertas, itemsPerAlerta]);

  const totalPagesAlertas = Math.ceil(alertasFiltradas.length / itemsPerAlerta);

  // Resetear página cuando cambian los filtros
  useEffect(() => {
    setPageMantenimientos(1);
  }, [busquedaMantenimientos, filtroEstadoMantenimiento, itemsPerMantenimiento]);

  useEffect(() => {
    setPageAlertas(1);
  }, [busquedaAlertas, filtroSeveridad, itemsPerAlerta]);

  if (!data) return <div className="cargando-container"><div className="cargando-spinner"></div><p>Cargando hoja de vida…</p></div>;

  const { equipo, kpis, mantenimientos, alertas } = data;

  return (
    <div className="dash">
      <aside className="sidebar">
        <div className="logo">
          <h1>INDUSYNC</h1>
          <span>CONNECT</span>
        </div>
        <nav>
          <a href="#dashboard" className="nav-item">📊 Dashboard</a>
          <a href="#dispositivos" className="nav-item activo">🖥️ Dispositivos</a>
          <a href="#analytics" className="nav-item">📈 Analytics</a>
          <a href="#alertas" className="nav-item">🔔 Alertas</a>
        </nav>
      </aside>

      <main className="content hv-contenido">
        {/* ENCABEZADO */}
        <div className="card hv-encabezado">
          <div className="hv-icono">🚛</div>
          <div className="hv-datos">
            <h2 className="hv-titulo">{equipo.nombre}</h2>
            <p className="hv-subtitulo">{equipo.codigo} · {equipo.ubicacion}</p>
            <span className={`estado-badge ${String(equipo.estado).toUpperCase().includes('ACTIV') ? 'activo' : 'inactivo'}`}>
              {String(equipo.estado || '—').toUpperCase()}
            </span>
          </div>
          <button className="btn-volver" onClick={() => navigate('/dashboard')}>← Volver al Dashboard</button>
        </div>

        {/* KPIs DE CONFIABILIDAD */}
        <section className="kpis hv-seccion">
          <div className="kpi-card kpi-morado">
            <div className="kpi-icon morado">🔧</div>
            <div>
              <p>MTBF</p>
              <h3>{kpis?.mtbf_horas != null ? `${Number(kpis.mtbf_horas).toFixed(0)} h` : '—'}</h3>
              <small>tiempo medio entre fallas</small>
            </div>
          </div>
          
          <div className="kpi-card kpi-morado">
            <div className="kpi-icon morado">🛠️</div>
            <div>
              <p>MTTR</p>
              <h3>{kpis?.mttr_horas != null ? `${Number(kpis.mttr_horas).toFixed(1)} h` : '—'}</h3>
              <small>tiempo medio de reparación</small>
            </div>
          </div>
          
          <div className="kpi-card kpi-verde">
            <div className="kpi-icon verde">⚙️</div>
            <div>
              <p>Disponibilidad 90d</p>
              <h3>{kpis?.disponibilidad_90d != null ? `${Number(kpis.disponibilidad_90d).toFixed(1)}%` : '—'}</h3>
              <small>ventana móvil</small>
            </div>
          </div>
          
          <div className="kpi-card kpi-naranja">
            <div className="kpi-icon naranja">📋</div>
            <div>
              <p>OTs abiertas</p>
              <h3>{kpis?.ot_abiertas ?? 0}</h3>
              <small>órdenes de trabajo</small>
            </div>
          </div>
        </section>

        {/* TELEMETRÍA EN VIVO */}
        <section className="kpis hv-seccion">
          <div className="kpi-card kpi-azul">
            <div className="kpi-icon azul">🌡️</div>
            <div>
              <p>Temperatura</p>
              <h3 className={equipo.temperatura >= 90 ? 'temp-alta' : equipo.temperatura >= 60 ? 'temp-media' : 'temp-normal'}>
                {equipo.temperatura != null ? `${Number(equipo.temperatura).toFixed(1)}°C` : '--'}
              </h3>
              <small>{timeAgo(equipo.ultima_lectura)}</small>
            </div>
          </div>
          
          <div className="kpi-card kpi-azul">
            <div className="kpi-icon azul">🔵</div>
            <div>
              <p>Presión</p>
              <h3>{equipo.presion != null ? `${Number(equipo.presion).toFixed(0)} Bar` : '--'}</h3>
              <small>{timeAgo(equipo.ultima_lectura)}</small>
            </div>
          </div>
          
          <div className="kpi-card kpi-azul">
            <div className="kpi-icon azul">📳</div>
            <div>
              <p>Vibración</p>
              <h3>{equipo.vibracion != null ? `${Number(equipo.vibracion).toFixed(2)} g` : '--'}</h3>
              <small>{timeAgo(equipo.ultima_lectura)}</small>
            </div>
          </div>
          
          <div className="kpi-card kpi-verde">
            <div className="kpi-icon verde">📡</div>
            <div>
              <p>Última conexión</p>
              <h3>{timeAgo(equipo.ultima_conexion)}</h3>
              <small>instalada: {equipo.fecha_instalacion ? new Date(equipo.fecha_instalacion).toLocaleDateString() : '—'}</small>
            </div>
          </div>
        </section>

        {/* HISTORIAL DE MANTENIMIENTOS CON PAGINACIÓN */}
        <section className="card tabla-card hv-seccion">
          <div className="card-head">
            <h4>📋 Historial de Mantenimientos</h4>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="🔍 Buscar..."
                value={busquedaMantenimientos}
                onChange={(e) => setBusquedaMantenimientos(e.target.value)}
                className="buscador-input"
              />
              <select
                value={filtroEstadoMantenimiento}
                onChange={(e) => setFiltroEstadoMantenimiento(e.target.value)}
                className="filtro-select"
              >
                <option value="TODOS">Todos los estados</option>
                <option value="ABIERTA">Abierta</option>
                <option value="EN_PROGRESO">En Progreso</option>
                <option value="CERRADA">Cerrada</option>
              </select>
              <button 
                className="btn-primary" 
                onClick={() => {
                  setEditMode(false);
                  setFormData({ tipo_mantenimiento: 'CORRECTIVO', tecnico_responsable: '', descripcion_trabajo: '' });
                  setShowModal(true);
                }}
              >
                + Nueva OT
              </button>
            </div>
          </div>
          
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th>Técnico</th>
                  <th>Descripción</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {mantenimientosPaginados.map((m, i) => (
                  <tr key={i}>
                    <td><span className="badge-tipo">{m.tipo || m.tipo_mantenimiento || '—'}</span></td>
                    <td>
                      <span className={`estado-badge ${m.estado === 'CERRADA' ? 'inactivo' : m.estado === 'EN_PROGRESO' ? 'mantenimiento' : 'activo'}`}>
                        {m.estado || '—'}
                      </span>
                    </td>
                    <td>{m.fecha_inicio ? new Date(m.fecha_inicio).toLocaleDateString() : '—'}</td>
                    <td>{m.tecnico_responsable || '—'}</td>
                    <td className="descripcion-cell">{m.descripcion || m.descripcion_trabajo || m.detalle || '—'}</td>
                    <td>
                      <div className="action-buttons">
                        {m.estado !== 'CERRADA' && (
                          <>
                            <button className="btn-editar" onClick={() => handleEditarOT(m)} title="Editar">✏️</button>
                            <button className="btn-eliminar" onClick={() => handleEliminarOT(m.id_mantenimiento)} title="Eliminar">🗑️</button>
                            <button className="btn-avanzar" onClick={() => handleAvanzarOT(m.id_mantenimiento)} title="Avanzar">→</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!mantenimientosPaginados.length && (
                  <tr>
                    <td colSpan="6">
                      <div className="empty-state">
                        <div className="empty-state-icon">📭</div>
                        <p>No se encontraron mantenimientos con los filtros aplicados</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          {/* Paginación para Mantenimientos */}
          {mantenimientosFiltrados.length > 0 && (
            <Pagination
              currentPage={pageMantenimientos}
              totalPages={totalPagesMantenimientos}
              onPageChange={setPageMantenimientos}
              itemsPerPage={itemsPerMantenimiento}
              onItemsPerPageChange={setItemsPerMantenimiento}
              totalItems={mantenimientosFiltrados.length}
            />
          )}
        </section>

        {/* HISTORIAL DE ALERTAS CON PAGINACIÓN */}
        <section className="card tabla-card hv-seccion">
          <div className="card-head">
            <h4>🔔 Historial de Alertas</h4>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="🔍 Buscar..."
                value={busquedaAlertas}
                onChange={(e) => setBusquedaAlertas(e.target.value)}
                className="buscador-input"
              />
              <select
                value={filtroSeveridad}
                onChange={(e) => setFiltroSeveridad(e.target.value)}
                className="filtro-select"
              >
                <option value="TODAS">Todas las severidades</option>
                <option value="CRITICA">Crítica</option>
                <option value="ALTA">Alta</option>
                <option value="MEDIA">Media</option>
              </select>
            </div>
          </div>
          
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Valor</th>
                  <th>Severidad</th>
                  <th>Descripción</th>
                  <th>Cuándo</th>
                </tr>
              </thead>
              <tbody>
                {alertasPaginadas.map((a, i) => (
                  <tr key={i}>
                    <td><span className="badge-tipo">{a.tipo_alerta || a.tipo || '—'}</span></td>
                    <td><span className="valor-badge">{a.valor_lectura ?? '—'}</span></td>
                    <td>
                      <span className={`severidad-badge ${a.severidad?.toLowerCase()}`}>
                        {a.severidad === 'CRITICA' ? '🔴' : a.severidad === 'ALTA' ? '🟠' : '🟡'} {a.severidad || '—'}
                      </span>
                    </td>
                    <td className="descripcion-cell">{a.descripcion || '—'}</td>
                    <td><span className="time-cell">{timeAgo(a.fecha || a.timestamp_alerta)}</span></td>
                  </tr>
                ))}
                {!alertasPaginadas.length && (
                  <tr>
                    <td colSpan="5">
                      <div className="empty-state">
                        <div className="empty-state-icon">✅</div>
                        <p>No hay alertas registradas</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          {/* Paginación para Alertas */}
          {alertasFiltradas.length > 0 && (
            <Pagination
              currentPage={pageAlertas}
              totalPages={totalPagesAlertas}
              onPageChange={setPageAlertas}
              itemsPerPage={itemsPerAlerta}
              onItemsPerPageChange={setItemsPerAlerta}
              totalItems={alertasFiltradas.length}
            />
          )}
        </section>
      </main>

      {/* MODAL: Nueva/Editar OT */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editMode ? '✏️ Editar Orden de Trabajo' : '➕ Nueva Orden de Trabajo'}</h3>
              <button className="btn-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={editMode ? handleActualizarOT : handleCrearOT}>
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
                  {loading ? 'Guardando...' : editMode ? 'Actualizar OT' : 'Crear OT'}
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