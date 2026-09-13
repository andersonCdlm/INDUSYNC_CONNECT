/* ============================================================
  Dispositivos.jsx — Gestión de Maquinaria
  INDUSYNC CONNECT
  ============================================================ */
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faDesktop, faSearch, faPlus, faMicrochip, faMapMarkerAlt,
  faCheckCircle, faExclamationCircle, faClock, faThermometerHalf,
  faTrash, faEdit, faEye
} from '@fortawesome/free-solid-svg-icons';
import './Dispositivos.css';

const API_MANAGE = 'http://localhost:3000';

// --- Función para tiempo relativo ---
const timeAgo = (fechaISO) => {
  if (!fechaISO) return '—';
  const s = Math.floor((Date.now() - new Date(fechaISO).getTime()) / 1000);
  if (s < 0) return 'hace instantes';
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
};

// --- Función helper para obtener campo con múltiples posibles nombres ---
const getField = (obj, possibleNames, defaultValue = null) => {
  for (const name of possibleNames) {
    if (obj[name] !== undefined && obj[name] !== null) {
      return obj[name];
    }
  }
  return defaultValue;
};

// --- Componente de Paginación ---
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
    <div className="disp-pagination">
      <div className="disp-pagination-info">
        Mostrando {Math.min((currentPage - 1) * itemsPerPage + 1, totalItems)} - {Math.min(currentPage * itemsPerPage, totalItems)} de {totalItems} registros
      </div>
      <div className="disp-pagination-controls">
        <div className="disp-items-per-page">
          <label>Registros:</label>
          <select value={itemsPerPage} onChange={(e) => onItemsPerPageChange(Number(e.target.value))}>
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
          </select>
        </div>
        <div className="disp-pagination-buttons">
          <button className="disp-page-btn" onClick={() => onPageChange(1)} disabled={currentPage === 1}>«</button>
          <button className="disp-page-btn" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}>‹</button>
          {getPages().map(page => (
            <button key={page} className={`disp-page-btn ${currentPage === page ? 'active' : ''}`} onClick={() => onPageChange(page)}>{page}</button>
          ))}
          <button className="disp-page-btn" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages}>›</button>
          <button className="disp-page-btn" onClick={() => onPageChange(totalPages)} disabled={currentPage === totalPages}>»</button>
        </div>
      </div>
    </div>
  );
};

const Dispositivos = () => {
  const navigate = useNavigate();
  const [dispositivos, setDispositivos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [error, setError] = useState(null);
  const [userInfo, setUserInfo] = useState(null);

  useEffect(() => {
    cargarDispositivos();
  }, []);

  const cargarDispositivos = async () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');

    let user = null;
    try {
      user = userStr ? JSON.parse(userStr) : null;
    } catch (e) {
      console.error('Error al parsear usuario del localStorage:', e);
    }
    setUserInfo(user);

    try {
      setLoading(true);
      const response = await axios.get(`${API_MANAGE}/api/devices`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('📡 Response del backend:', response.data); // DEBUG

      let data = response.data.data || response.data;
      if (!Array.isArray(data)) data = [];

      // Normalizar datos con fallbacks para diferentes nombres de campos
      const dispositivosNormalizados = data.map(d => ({
        id: getField(d, ['id_dispositivo', 'id', 'device_id', 'deviceId'], 'N/A'),
        nombre: getField(d, ['nombre_maquina', 'nombre', 'name', 'machine_name', 'nombreDispositivo'], ''),
        ubicacion: getField(d, ['ubicacion_obra', 'ubicacion', 'location', 'work_location', 'ubicacionObra'], ''),
        estado: getField(d, ['estado', 'status', 'state'], 'INACTIVO'),
        temperatura: getField(d, ['temperatura', 'temp', 'temperature'], null),
        ultimaConexion: getField(d, ['ultima_conexion', 'last_sync', 'lastConnection', 'ultimaConexion', 'last_connection'], null),
        // Guardar el objeto original por si necesitamos otros campos
        original: d
      }));

      console.log('📦 Dispositivos normalizados:', dispositivosNormalizados); // DEBUG
      
      setDispositivos(dispositivosNormalizados);
      setError(null);
    } catch (err) {
      console.error('❌ Error cargando dispositivos:', err);
      setError('No se pudieron cargar los dispositivos.');
    } finally {
      setLoading(false);
    }
  };

  const dispositivosFiltrados = useMemo(() => {
    return dispositivos.filter(d => {
      const codigo = (d.id || '').toLowerCase();
      const nombre = (d.nombre || '').toLowerCase();
      const ubicacion = (d.ubicacion || '').toLowerCase();
      const estado = (d.estado || '').toUpperCase();
      
      const coincideBusqueda = 
        codigo.includes(busqueda.toLowerCase()) ||
        nombre.includes(busqueda.toLowerCase()) ||
        ubicacion.includes(busqueda.toLowerCase());
      
      const coincideEstado = 
        filtroEstado === 'TODOS' || 
        estado === filtroEstado;
      
      return coincideBusqueda && coincideEstado;
    });
  }, [dispositivos, busqueda, filtroEstado]);

  const dispositivosPaginados = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return dispositivosFiltrados.slice(startIndex, startIndex + itemsPerPage);
  }, [dispositivosFiltrados, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(dispositivosFiltrados.length / itemsPerPage);

  useEffect(() => { setCurrentPage(1); }, [busqueda, filtroEstado, itemsPerPage]);

  const handleVerDetalles = (id) => {
    navigate('/maquinas/' + id);
  };

  const handleEliminar = async (e, id, nombre) => {
    e.stopPropagation();
    if (!window.confirm(`¿Está seguro de eliminar "${nombre || 'este dispositivo'}"?`)) return;
    
    const token = localStorage.getItem('token');
    try {
      await axios.delete(`${API_MANAGE}/api/devices/${id}`, {
        headers: { Authorization: 'Bearer ' + token }
      });
      cargarDispositivos();
    } catch (err) {
      console.error('Error eliminando:', err);
      alert('Error al eliminar el dispositivo');
    }
  };

  const getEstadoClass = (estado) => {
    const e = String(estado || '').toUpperCase();
    if (e.includes('ACTIV')) return 'activo';
    if (e.includes('MANTEN')) return 'mantenimiento';
    return 'inactivo';
  };

  const getTempClass = (temp) => {
    if (temp === null || temp === undefined || temp === '--') return 'sin-dato';
    if (temp >= 90) return 'temp-alta';
    if (temp >= 60) return 'temp-media';
    return 'temp-normal';
  };

  if (loading) {
    return (
      <div className="disp-loading">
        <div className="disp-spinner"></div>
        <p>Cargando dispositivos...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="disp-error">
        <p>️ {error}</p>
        <button onClick={cargarDispositivos}> Reintentar</button>
      </div>
    );
  }

  return (
    <div className="dispositivos-page">
      {/* ENCABEZADO */}
      <div className="disp-header-card">
        <div className="disp-header-content">
          <div className="disp-header-icon">
            <FontAwesomeIcon icon={faDesktop} />
          </div>
          <div className="disp-header-info">
            <h1>Estado de Equipos Conectados</h1>
            <p>
              {dispositivos.length} dispositivos registrados · 
              {dispositivos.filter(d => String(d.estado).toUpperCase().includes('ACTIV')).length} activos
              {userInfo?.id_empresa && ` · Empresa ID: ${userInfo.id_empresa}`}
              {userInfo?.empresa_id && ` · Empresa ID: ${userInfo.empresa_id}`}
            </p>
          </div>
          <div className="disp-header-actions">
            <span className="disp-mqtt-badge">
              <span className="mqtt-dot"></span>
              MQTT ACTIVO
            </span>
            <button className="disp-btn-primary" onClick={() => navigate('/nueva-maquina')}>
              <FontAwesomeIcon icon={faPlus} /> Nueva Máquina
            </button>
          </div>
        </div>
      </div>

      {/* BUSCADOR Y FILTROS */}
      <div className="disp-filtros-card">
        <div className="disp-buscador-wrapper">
          <FontAwesomeIcon icon={faSearch} className="disp-buscador-icon" />
          <input
            type="text"
            placeholder="Buscar por código, nombre o ubicación..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="disp-buscador-input"
          />
          {busqueda && (
            <button className="disp-buscador-clear" onClick={() => setBusqueda('')}>✕</button>
          )}
        </div>
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="disp-filtro-select"
        >
          <option value="TODOS">Todos los estados</option>
          <option value="ACTIVO">Activo</option>
          <option value="INACTIVO">Inactivo</option>
          <option value="MANTENIMIENTO">Mantenimiento</option>
        </select>
      </div>

      {/* TABLA */}
      <div className="disp-table-card">
        <div className="disp-table-responsive">
          <table className="disp-modern-table">
            <thead>
              <tr>
                <th>EQUIPO</th>
                <th>NOMBRE / UBICACIÓN</th>
                <th>ESTADO</th>
                <th>TEMPERATURA</th>
                <th>ÚLTIMA SINCRONIZACIÓN</th>
                <th>ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {dispositivosPaginados.map((d) => {
                const estadoClass = getEstadoClass(d.estado);
                const temp = d.temperatura != null ? Number(d.temperatura) : null;
                const tempClass = getTempClass(temp);
                
                return (
                  <tr 
                    key={d.id} 
                    className="disp-row-clickable"
                    onClick={() => handleVerDetalles(d.id)}
                  >
                    <td>
                      <div className="disp-equipo-cell">
                        <span className="disp-equipo-codigo">
                          <FontAwesomeIcon icon={faMicrochip} /> {d.id}
                        </span>
                        <span className="disp-equipo-id">ID: {d.id}</span>
                      </div>
                    </td>
                    <td>
                      <div className="disp-nombre-cell">
                        <strong>{d.nombre || 'Sin nombre'}</strong>
                        <span className="disp-ubicacion">
                          <FontAwesomeIcon icon={faMapMarkerAlt} size="xs" /> {d.ubicacion || '—'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`disp-estado-badge ${estadoClass}`}>
                        <span className="estado-dot"></span>
                        {estadoClass === 'activo' ? 'ACTIVO' : estadoClass === 'mantenimiento' ? 'MANTENIMIENTO' : 'INACTIVO'}
                      </span>
                    </td>
                    <td>
                      <span className={`disp-sensor-value ${tempClass}`}>
                        <FontAwesomeIcon icon={faThermometerHalf} />
                        {temp != null ? `${temp.toFixed(1)}°C` : '--'}
                      </span>
                    </td>
                    <td className="disp-time-cell">
                      <FontAwesomeIcon icon={faClock} size="sm" />
                      {timeAgo(d.ultimaConexion)}
                    </td>
                    <td>
                      <div className="disp-action-buttons" onClick={(e) => e.stopPropagation()}>
                        <button 
                          className="disp-btn-ver" 
                          onClick={() => handleVerDetalles(d.id)}
                          title="Ver hoja de vida"
                        >
                          <FontAwesomeIcon icon={faEye} />
                        </button>
                        <button 
                          className="disp-btn-editar" 
                          onClick={() => navigate(`/nueva-maquina?id=${d.id}`)}
                          title="Editar"
                        >
                          <FontAwesomeIcon icon={faEdit} />
                        </button>
                        <button 
                          className="disp-btn-eliminar" 
                          onClick={(e) => handleEliminar(e, d.id, d.nombre)}
                          title="Eliminar"
                        >
                          <FontAwesomeIcon icon={faTrash} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {dispositivosPaginados.length === 0 && (
                <tr>
                  <td colSpan="6">
                    <div className="disp-empty-state">
                      <div className="disp-empty-icon">
                        <FontAwesomeIcon icon={faExclamationCircle} size="3x" />
                      </div>
                      <p>
                        {dispositivos.length === 0 
                          ? 'No hay dispositivos registrados para tu empresa.' 
                          : 'No se encontraron dispositivos con los filtros aplicados.'}
                      </p>
                      {dispositivos.length === 0 && (
                        <button className="disp-btn-primary" onClick={() => navigate('/nueva-maquina')}>
                          <FontAwesomeIcon icon={faPlus} /> Registrar primera máquina
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {dispositivosFiltrados.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            onItemsPerPageChange={setItemsPerPage}
            totalItems={dispositivosFiltrados.length}
          />
        )}
      </div>
    </div>
  );
};

export default Dispositivos;