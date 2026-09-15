/* ============================================================
  HojaDeVida.jsx — Página de Hoja de Vida del Dispositivo
  INDUSYNC CONNECT - 
  ============================================================ */
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faTruck, faWrench, faTools, faCog, faClipboardList,
  faThermometerHalf, faCircle, faBroadcastTower, faSatelliteDish,
  faSearch, faEdit, faTrash, faArrowRight, faInbox, faCheckCircle,
  faBell, faHourglassHalf, faChartLine, faExclamationTriangle,
  faTachometerAlt, faIndustry, faCalendarAlt, faUser, faPlus, faBuilding, faClock, faSync
} from '@fortawesome/free-solid-svg-icons';
import './HojaDeVida.css';

const API_MANAGE = 'http://localhost:3000';

// --- FUNCIONES DE FORMATO ---
const timeAgo = (fechaISO) => {
  if (!fechaISO) return '—';
  const s = Math.floor((Date.now() - new Date(fechaISO).getTime()) / 1000);
  if (s < 0) return 'hace instantes';
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
};

const formatDate = (fechaISO) => {
  if (!fechaISO) return '—';
  return new Date(fechaISO).toLocaleDateString('es-CO', { 
    year: 'numeric', month: '2-digit', day: '2-digit' 
  });
};

const formatTime = (fechaISO) => {
  if (!fechaISO) return '—';
  return new Date(fechaISO).toLocaleTimeString('es-CO', { 
    hour: '2-digit', minute: '2-digit', second: '2-digit' 
  });
};

// --- COMPONENTE DE PAGINACIÓN ---
const Pagination = ({ currentPage, totalPages, onPageChange, itemsPerPage, onItemsPerPageChange, totalItems }) => {
  const getPages = () => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start < maxVisible - 1) start = Math.max(1, end - maxVisible + 1);
    for (let i = start; i <= end; i++) pages.push(i);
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
          <select value={itemsPerPage} onChange={(e) => onItemsPerPageChange(Number(e.target.value))} className="items-select">
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
          </select>
        </div>
        <div className="pagination-buttons">
          <button className="page-btn" onClick={() => onPageChange(1)} disabled={currentPage === 1}>«</button>
          <button className="page-btn" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}>‹</button>
          {getPages().map(page => (
            <button key={page} className={`page-btn ${currentPage === page ? 'active' : ''}`} onClick={() => onPageChange(page)}>{page}</button>
          ))}
          <button className="page-btn" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages}>›</button>
          <button className="page-btn" onClick={() => onPageChange(totalPages)} disabled={currentPage === totalPages}>»</button>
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
  const [lastUpdate, setLastUpdate] = useState(new Date());
  
  const [busquedaMantenimientos, setBusquedaMantenimientos] = useState('');
  const [filtroEstadoMantenimiento, setFiltroEstadoMantenimiento] = useState('TODOS');
  const [busquedaAlertas, setBusquedaAlertas] = useState('');
  const [filtroSeveridad, setFiltroSeveridad] = useState('TODAS');
  
  const [pageMantenimientos, setPageMantenimientos] = useState(1);
  const [itemsPerMantenimiento, setItemsPerMantenimiento] = useState(5);
  const [pageAlertas, setPageAlertas] = useState(1);
  const [itemsPerAlerta, setItemsPerAlerta] = useState(5);

  // Función para cargar datos
  const cargarDatos = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_MANAGE}/api/devices/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setData(response.data.data);
      setLastUpdate(new Date());
    } catch (err) {
      console.error('Error cargando dispositivo:', err);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    cargarDatos(); 
  }, [id]);

  // 🔔 ACTUALIZACIÓN AUTOMÁTICA - Cada 30 segundos
  useEffect(() => {
    const interval = setInterval(() => {
      console.log('🔄 Actualizando hoja de vida automáticamente...');
      cargarDatos();
    }, 30000); // Actualizar cada 30 segundos

    return () => clearInterval(interval);
  }, [id]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCrearOT = async (e) => {
    e.preventDefault();
    setLoading(true);
    const token = localStorage.getItem('token');
    try {
      await axios.post(`${API_MANAGE}/api/mantenimientos`, { id_dispositivo: id, ...formData }, { headers: { Authorization: `Bearer ${token}` } });
      setShowModal(false);
      setEditMode(false);
      setFormData({ tipo_mantenimiento: 'CORRECTIVO', tecnico_responsable: '', descripcion_trabajo: '' });
      await cargarDatos();
    } catch (error) {
      console.error('Error al crear OT:', error);
      alert('Error al crear la orden de trabajo');
    } finally { setLoading(false); }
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
      const otAEditar = data.mantenimientos.find(m => m.tecnico_responsable === formData.tecnico_responsable && m.fecha_inicio);
      if (otAEditar) {
        await axios.patch(`${API_MANAGE}/api/mantenimientos/${otAEditar.id_mantenimiento}`, formData, { headers: { Authorization: `Bearer ${token}` } });
      }
      setShowModal(false);
      setEditMode(false);
      setFormData({ tipo_mantenimiento: 'CORRECTIVO', tecnico_responsable: '', descripcion_trabajo: '' });
      await cargarDatos();
    } catch (error) {
      console.error('Error al actualizar OT:', error);
      alert('Error al actualizar la orden de trabajo');
    } finally { setLoading(false); }
  };

  const handleEliminarOT = async (otId) => {
    if (!window.confirm('¿Está seguro de eliminar esta orden de trabajo?')) return;
    const token = localStorage.getItem('token');
    try {
      await axios.delete(`${API_MANAGE}/api/mantenimientos/${otId}`, { headers: { Authorization: `Bearer ${token}` } });
      await cargarDatos();
    } catch (error) {
      console.error('Error al eliminar OT:', error);
      alert('Error al eliminar la orden de trabajo');
    }
  };

  const handleAvanzarOT = async (otId) => {
    if (!window.confirm('¿Avanzar el estado de esta orden de trabajo?')) return;
    const token = localStorage.getItem('token');
    try {
      await axios.patch(`${API_MANAGE}/api/mantenimientos/${otId}/avanzar`, {}, { headers: { Authorization: `Bearer ${token}` } });
      await cargarDatos();
    } catch (error) {
      console.error('Error al avanzar OT:', error);
      alert('Error al avanzar la orden de trabajo');
    }
  };

  const mantenimientosFiltrados = useMemo(() => {
    if (!data?.mantenimientos) return [];
    return data.mantenimientos.filter(m => {
      const coincideBusqueda = m.tipo?.toLowerCase().includes(busquedaMantenimientos.toLowerCase()) ||
        m.tecnico_responsable?.toLowerCase().includes(busquedaMantenimientos.toLowerCase()) ||
        m.descripcion?.toLowerCase().includes(busquedaMantenimientos.toLowerCase());
      const coincideEstado = filtroEstadoMantenimiento === 'TODOS' || m.estado === filtroEstadoMantenimiento;
      return coincideBusqueda && coincideEstado;
    });
  }, [data?.mantenimientos, busquedaMantenimientos, filtroEstadoMantenimiento]);

  const mantenimientosPaginados = useMemo(() => {
    const startIndex = (pageMantenimientos - 1) * itemsPerMantenimiento;
    return mantenimientosFiltrados.slice(startIndex, startIndex + itemsPerMantenimiento);
  }, [mantenimientosFiltrados, pageMantenimientos, itemsPerMantenimiento]);

  const totalPagesMantenimientos = Math.ceil(mantenimientosFiltrados.length / itemsPerMantenimiento);

  const alertasFiltradas = useMemo(() => {
    if (!data?.alertas) return [];
    return data.alertas.filter(a => {
      const coincideBusqueda = a.tipo_alerta?.toLowerCase().includes(busquedaAlertas.toLowerCase()) ||
        a.descripcion?.toLowerCase().includes(busquedaAlertas.toLowerCase());
      const coincideSeveridad = filtroSeveridad === 'TODAS' || a.severidad === filtroSeveridad;
      return coincideBusqueda && coincideSeveridad;
    });
  }, [data?.alertas, busquedaAlertas, filtroSeveridad]);

  const alertasPaginadas = useMemo(() => {
    const startIndex = (pageAlertas - 1) * itemsPerAlerta;
    return alertasFiltradas.slice(startIndex, startIndex + itemsPerAlerta);
  }, [alertasFiltradas, pageAlertas, itemsPerAlerta]);

  const totalPagesAlertas = Math.ceil(alertasFiltradas.length / itemsPerAlerta);

  useEffect(() => { setPageMantenimientos(1); }, [busquedaMantenimientos, filtroEstadoMantenimiento, itemsPerMantenimiento]);
  useEffect(() => { setPageAlertas(1); }, [busquedaAlertas, filtroSeveridad, itemsPerAlerta]);

  if (!data) return <div className="cargando-container"><div className="cargando-spinner"></div><p>Cargando hoja de vida…</p></div>;

  const { equipo, kpis, mantenimientos, alertas } = data;

  return (
    <div className="hoja-vida-page">
      {/* ENCABEZADO DE LA MÁQUINA */}
      <div className="hv-header-card">
        <div className="hv-header-content">
          <div className="hv-icon-box">
            <FontAwesomeIcon icon={faTruck} size="2x" />
          </div>
          <div className="hv-info">
            <h1 className="hv-maquina-nombre">{equipo.nombre}</h1>
            <p className="hv-maquina-codigo">
              <FontAwesomeIcon icon={faIndustry} /> {equipo.codigo} · {equipo.ubicacion}
            </p>
            {equipo.empresa && <p className="hv-maquina-empresa"><FontAwesomeIcon icon={faBuilding} /> {equipo.empresa}</p>}
            <span className={`hv-estado-badge ${String(equipo.estado).toUpperCase().includes('ACTIV') ? 'activo' : 'inactivo'}`}>
              <FontAwesomeIcon icon={faCircle} size="xs" /> {String(equipo.estado || '—').toUpperCase()}
            </span>
            <span className="hv-last-update">
              <FontAwesomeIcon icon={faSync} className={loading ? 'spinning' : ''} />
              Actualizado: {lastUpdate.toLocaleTimeString()}
            </span>
          </div>
          <div className="hv-header-actions">
            <button className="hv-btn-refresh" onClick={cargarDatos} title="Actualizar ahora" disabled={loading}>
              <FontAwesomeIcon icon={faSync} />
            </button>
            <button className="hv-btn-volver" onClick={() => navigate('/dashboard')}>
              <FontAwesomeIcon icon={faArrowRight} rotation={180} /> Volver al Dashboard
            </button>
          </div>
        </div>
      </div>

      {/* KPIs DE CONFIABILIDAD */}
      <section className="hv-kpis-grid">
        <div className="hv-kpi-card hv-kpi-morado">
          <div className="hv-kpi-icon"><FontAwesomeIcon icon={faWrench} /></div>
          <div className="hv-kpi-content">
            <p className="hv-kpi-label">MTBF</p>
            <h3 className="hv-kpi-value">{kpis?.mtbf_horas != null ? `${Number(kpis.mtbf_horas).toFixed(0)} h` : '—'}</h3>
            <small>tiempo medio entre fallas</small>
          </div>
        </div>
        
        <div className="hv-kpi-card hv-kpi-morado">
          <div className="hv-kpi-icon"><FontAwesomeIcon icon={faTools} /></div>
          <div className="hv-kpi-content">
            <p className="hv-kpi-label">MTTR</p>
            <h3 className="hv-kpi-value">{kpis?.mttr_horas != null ? `${Number(kpis.mttr_horas).toFixed(1)} h` : '—'}</h3>
            <small>tiempo medio de reparación</small>
          </div>
        </div>
        
        <div className="hv-kpi-card hv-kpi-verde">
          <div className="hv-kpi-icon"><FontAwesomeIcon icon={faCog} /></div>
          <div className="hv-kpi-content">
            <p className="hv-kpi-label">DISPONIBILIDAD 90D</p>
            <h3 className="hv-kpi-value">{kpis?.disponibilidad_90d != null ? `${Number(kpis.disponibilidad_90d).toFixed(1)}%` : '—'}</h3>
            <small>ventana móvil</small>
          </div>
        </div>
        
        <div className="hv-kpi-card hv-kpi-naranja">
          <div className="hv-kpi-icon"><FontAwesomeIcon icon={faClipboardList} /></div>
          <div className="hv-kpi-content">
            <p className="hv-kpi-label">OTS ABIERTAS</p>
            <h3 className="hv-kpi-value">{kpis?.ot_abiertas ?? 0}</h3>
            <small>órdenes de trabajo</small>
          </div>
        </div>
      </section>

      {/* TELEMETRÍA EN VIVO */}
      <section className="hv-kpis-grid">
        <div className="hv-kpi-card hv-kpi-azul">
          <div className="hv-kpi-icon"><FontAwesomeIcon icon={faThermometerHalf} /></div>
          <div className="hv-kpi-content">
            <p className="hv-kpi-label">TEMPERATURA</p>
            <h3 className={`hv-kpi-value ${equipo.temperatura >= 90 ? 'temp-alta' : equipo.temperatura >= 60 ? 'temp-media' : 'temp-normal'}`}>
              {equipo.temperatura != null ? `${Number(equipo.temperatura).toFixed(1)}°C` : '--'}
            </h3>
            <small><FontAwesomeIcon icon={faClock} /> {timeAgo(equipo.ultima_lectura)}</small>
          </div>
        </div>
        
        <div className="hv-kpi-card hv-kpi-azul">
          <div className="hv-kpi-icon"><FontAwesomeIcon icon={faTachometerAlt} /></div>
          <div className="hv-kpi-content">
            <p className="hv-kpi-label">PRESIÓN</p>
            <h3 className="hv-kpi-value">{equipo.presion != null ? `${Number(equipo.presion).toFixed(0)} Bar` : '--'}</h3>
            <small><FontAwesomeIcon icon={faClock} /> {timeAgo(equipo.ultima_lectura)}</small>
          </div>
        </div>
        
        <div className="hv-kpi-card hv-kpi-azul">
          <div className="hv-kpi-icon"><FontAwesomeIcon icon={faBroadcastTower} /></div>
          <div className="hv-kpi-content">
            <p className="hv-kpi-label">VIBRACIÓN</p>
            <h3 className="hv-kpi-value">{equipo.vibracion != null ? `${Number(equipo.vibracion).toFixed(2)} g` : '--'}</h3>
            <small><FontAwesomeIcon icon={faClock} /> {timeAgo(equipo.ultima_lectura)}</small>
          </div>
        </div>
        
        <div className="hv-kpi-card hv-kpi-verde">
          <div className="hv-kpi-icon"><FontAwesomeIcon icon={faSatelliteDish} /></div>
          <div className="hv-kpi-content">
            <p className="hv-kpi-label">ÚLTIMA CONEXIÓN</p>
            <h3 className="hv-kpi-value">{timeAgo(equipo.ultima_conexion)}</h3>
            <small><FontAwesomeIcon icon={faCalendarAlt} /> instalada: {equipo.fecha_instalacion ? new Date(equipo.fecha_instalacion).toLocaleDateString() : '—'}</small>
          </div>
        </div>
      </section>

      {/* HISTORIAL DE MANTENIMIENTOS */}
      <section className="hv-table-card">
        <div className="hv-table-header">
          <h2><FontAwesomeIcon icon={faClipboardList} /> Historial de Mantenimientos</h2>
          <div className="hv-table-actions">
            <div className="hv-search-box">
              <FontAwesomeIcon icon={faSearch} />
              <input
                type="text"
                placeholder="Buscar..."
                value={busquedaMantenimientos}
                onChange={(e) => setBusquedaMantenimientos(e.target.value)}
                className="hv-buscador"
              />
            </div>
            <select
              value={filtroEstadoMantenimiento}
              onChange={(e) => setFiltroEstadoMantenimiento(e.target.value)}
              className="hv-filtro"
            >
              <option value="TODOS">Todos los estados</option>
              <option value="ABIERTA">Abierta</option>
              <option value="EN_PROGRESO">En Progreso</option>
              <option value="CERRADA">Cerrada</option>
            </select>
            <button className="hv-btn-primary" onClick={() => { setEditMode(false); setFormData({ tipo_mantenimiento: 'CORRECTIVO', tecnico_responsable: '', descripcion_trabajo: '' }); setShowModal(true); }}>
              <FontAwesomeIcon icon={faPlus} /> Nueva OT
            </button>
          </div>
        </div>
        
        <div className="hv-table-responsive">
          <table className="hv-modern-table">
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
                <tr key={m.id_mantenimiento || i}>
                  <td><span className="hv-badge-tipo">{m.tipo || m.tipo_mantenimiento || '—'}</span></td>
                  <td><span className={`hv-estado-badge ${m.estado === 'CERRADA' ? 'cerrada' : m.estado === 'EN_PROGRESO' ? 'progreso' : 'abierta'}`}>{m.estado || '—'}</span></td>
                  <td>{m.fecha_inicio ? new Date(m.fecha_inicio).toLocaleDateString() : '—'}</td>
                  <td>{m.tecnico_responsable || <span className="text-muted"><FontAwesomeIcon icon={faUser} /> —</span>}</td>
                  <td className="hv-descripcion-cell">{m.descripcion || m.descripcion_trabajo || m.detalle || '—'}</td>
                  <td>
                    <div className="hv-action-buttons">
                      {m.estado !== 'CERRADA' && (<>
                        <button className="hv-btn-editar" onClick={() => handleEditarOT(m)} title="Editar">
                          <FontAwesomeIcon icon={faEdit} />
                        </button>
                        <button className="hv-btn-eliminar" onClick={() => handleEliminarOT(m.id_mantenimiento)} title="Eliminar">
                          <FontAwesomeIcon icon={faTrash} />
                        </button>
                        <button className="hv-btn-avanzar" onClick={() => handleAvanzarOT(m.id_mantenimiento)} title="Avanzar">
                          <FontAwesomeIcon icon={faArrowRight} />
                        </button>
                      </>)}
                    </div>
                  </td>
                </tr>
              ))}
              {!mantenimientosPaginados.length && (
                <tr><td colSpan="6"><div className="hv-empty-state"><div className="hv-empty-icon"><FontAwesomeIcon icon={faInbox} size="3x" /></div><p>No se encontraron mantenimientos</p></div></td></tr>
              )}
            </tbody>
          </table>
        </div>
        
        {mantenimientosFiltrados.length > 0 && (
          <Pagination currentPage={pageMantenimientos} totalPages={totalPagesMantenimientos} onPageChange={setPageMantenimientos} itemsPerPage={itemsPerMantenimiento} onItemsPerPageChange={setItemsPerMantenimiento} totalItems={mantenimientosFiltrados.length} />
        )}
      </section>

      {/* HISTORIAL DE ALERTAS */}
      <section className="hv-table-card">
        <div className="hv-table-header">
          <h2><FontAwesomeIcon icon={faBell} /> Historial de Alertas y Conexiones</h2>
          <div className="hv-table-actions">
            <div className="hv-search-box">
              <FontAwesomeIcon icon={faSearch} />
              <input type="text" placeholder="Buscar..." value={busquedaAlertas} onChange={(e) => setBusquedaAlertas(e.target.value)} className="hv-buscador" />
            </div>
            <select value={filtroSeveridad} onChange={(e) => setFiltroSeveridad(e.target.value)} className="hv-filtro">
              <option value="TODAS">Todas las severidades</option>
              <option value="CRITICA">Crítica</option>
              <option value="ALTA">Alta</option>
              <option value="MEDIA">Media</option>
            </select>
          </div>
        </div>
        
        <div className="hv-table-responsive">
          <table className="hv-modern-table">
            <thead>
              <tr>
                <th style={{width: '10%'}}>Tipo</th>
                <th style={{width: '10%'}}>Valor</th>
                <th style={{width: '10%'}}>Severidad</th>
                <th style={{width: '15%'}}>Fecha/Hora Inicio</th>
                <th style={{width: '15%'}}>Fecha/Hora Fin</th>
                <th style={{width: '40%'}}>Descripción</th>
              </tr>
            </thead>
            <tbody>
              {alertasPaginadas.map((a, i) => {
                const inicio = a.fecha_inicio || a.timestamp_inicio || a.fecha || a.timestamp_alerta;
                const fin = a.fecha_fin || a.timestamp_fin;
                const estaCerrada = !!fin;

                return (
                  <tr key={a.id_alerta || a.id || i} className={estaCerrada ? 'alerta-cerrada' : 'alerta-activa'}>
                    <td><span className="hv-badge-tipo">{a.tipo_alerta || a.tipo || '—'}</span></td>
                    <td><span className="hv-valor-badge">{a.valor_lectura ?? a.valor ?? '—'}</span></td>
                    <td><span className={`hv-severidad-badge ${String(a.severidad).toLowerCase()}`}>
                      <FontAwesomeIcon icon={faExclamationTriangle} /> {a.severidad || '—'}
                    </span></td>
                    
                    <td className="hv-fecha-hora-cell">
                      {inicio ? (
                        <>
                          <div className="hv-fecha-line">{formatDate(inicio)}</div>
                          <div className="hv-hora-line">{formatTime(inicio)}</div>
                        </>
                      ) : '—'}
                    </td>
                    
                    <td className="hv-fecha-hora-cell">
                      {fin ? (
                        <>
                          <div className="hv-fecha-line hv-fecha-cierre">{formatDate(fin)}</div>
                          <div className="hv-hora-line hv-hora-cierre">{formatTime(fin)}</div>
                        </>
                      ) : inicio ? (
                        <span className="en-progreso-compact">
                          <FontAwesomeIcon icon={faHourglassHalf} /> En curso desde {formatDate(inicio)} {formatTime(inicio)}
                        </span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    
                    <td className="hv-descripcion-cell">{a.descripcion || '—'}</td>
                  </tr>
                );
              })}
              {!alertasPaginadas.length && (
                <tr><td colSpan="6"><div className="hv-empty-state"><div className="hv-empty-icon"><FontAwesomeIcon icon={faCheckCircle} size="3x" /></div><p>No hay alertas registradas</p></div></td></tr>
              )}
            </tbody>
          </table>
        </div>
        
        {alertasFiltradas.length > 0 && (
          <Pagination currentPage={pageAlertas} totalPages={totalPagesAlertas} onPageChange={setPageAlertas} itemsPerPage={itemsPerAlerta} onItemsPerPageChange={setItemsPerAlerta} totalItems={alertasFiltradas.length} />
        )}
      </section>

      {/* MODAL */}
      {showModal && (
        <div className="hv-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="hv-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="hv-modal-header">
              <h3>{editMode ? <><FontAwesomeIcon icon={faEdit} /> Editar Orden de Trabajo</> : <><FontAwesomeIcon icon={faPlus} /> Nueva Orden de Trabajo</>}</h3>
              <button className="hv-btn-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={editMode ? handleActualizarOT : handleCrearOT}>
              <div className="hv-form-group">
                <label>Tipo de Mantenimiento</label>
                <select name="tipo_mantenimiento" value={formData.tipo_mantenimiento} onChange={handleInputChange} required>
                  <option value="CORRECTIVO">Correctivo</option>
                  <option value="PREVENTIVO">Preventivo</option>
                  <option value="PREDICTIVO">Predictivo</option>
                </select>
              </div>
              <div className="hv-form-group">
                <label><FontAwesomeIcon icon={faUser} /> Técnico Responsable</label>
                <input type="text" name="tecnico_responsable" value={formData.tecnico_responsable} onChange={handleInputChange} placeholder="Nombre del técnico" required />
              </div>
              <div className="hv-form-group">
                <label>Descripción del Trabajo</label>
                <textarea name="descripcion_trabajo" value={formData.descripcion_trabajo} onChange={handleInputChange} placeholder="Describa el trabajo a realizar..." rows="4" required />
              </div>
              <div className="hv-modal-actions">
                <button type="button" className="hv-btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="hv-btn-primary" disabled={loading}>{loading ? 'Guardando...' : editMode ? 'Actualizar OT' : 'Crear OT'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HojaDeVida;