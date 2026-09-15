/* ============================================================
  Alertas.jsx — Gestión de Alertas para ADMIN_EMPRESA 
  INDUSYNC CONNECT -
  ============================================================ */

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faBell, faSearch, faExclamationTriangle, faExclamationCircle, 
  faInfoCircle, faCheckCircle, faFilter, faTimes, faCalendar,
  faSort, faSortUp, faSortDown, faThermometerHalf, faWaveSquare, faGaugeHigh,
  faChevronLeft, faChevronRight, faAngleDoubleLeft, faAngleDoubleRight, faSync, faMicrochip
} from '@fortawesome/free-solid-svg-icons';
import './Alertas.css';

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

// --- Componente de Paginación CORREGIDO ---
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
        Mostrando {Math.min((currentPage - 1) * itemsPerPage + 1, totalItems)} - {Math.min(currentPage * itemsPerPage, totalItems)} de {totalItems} alertas
      </div>
      <div className="pagination-controls">
        <div className="items-per-page">
          <label>Registros:</label>
          <select value={itemsPerPage} onChange={(e) => onItemsPerPageChange(Number(e.target.value))}>
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
        <div className="pagination-buttons">
          <button 
            className="pagination-btn" 
            onClick={() => onPageChange(1)} 
            disabled={currentPage === 1}
            title="Primera página"
          >
            <FontAwesomeIcon icon={faAngleDoubleLeft} />
          </button>
          <button 
            className="pagination-btn" 
            onClick={() => onPageChange(currentPage - 1)} 
            disabled={currentPage === 1}
            title="Página anterior"
          >
            <FontAwesomeIcon icon={faChevronLeft} />
          </button>
          {getPages().map(page => (
            <button 
              key={page} 
              className={`pagination-btn ${currentPage === page ? 'active' : ''}`} 
              onClick={() => onPageChange(page)}
            >
              {page}
            </button>
          ))}
          <button 
            className="pagination-btn" 
            onClick={() => onPageChange(currentPage + 1)} 
            disabled={currentPage === totalPages}
            title="Página siguiente"
          >
            <FontAwesomeIcon icon={faChevronRight} />
          </button>
          <button 
            className="pagination-btn" 
            onClick={() => onPageChange(totalPages)} 
            disabled={currentPage === totalPages}
            title="Última página"
          >
            <FontAwesomeIcon icon={faAngleDoubleRight} />
          </button>
        </div>
      </div>
    </div>
  );
};

const Alertas = () => {
  const [alertas, setAlertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtroSeveridad, setFiltroSeveridad] = useState('TODAS');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [sortConfig, setSortConfig] = useState({ key: 'fecha', direction: 'desc' });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [error, setError] = useState(null);
  const [userInfo, setUserInfo] = useState(null);

  // Cargar alertas desde el backend
  const cargarAlertas = async () => {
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
      const response = await axios.get(`${API_MANAGE}/api/alerts`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('📡 Response del backend:', response.data);

      let data = response.data.data || response.data;
      if (!Array.isArray(data)) data = [];

      // Normalizar datos con fallbacks para diferentes nombres de campos
      const alertasNormalizadas = data.map(a => ({
        id: getField(a, ['id_alerta', 'id', 'alert_id', 'alertId'], 'N/A'),
        id_dispositivo: getField(a, ['id_dispositivo', 'device_id', 'deviceId'], 'N/A'),
        tipo: getField(a, ['tipo_alerta', 'tipo', 'type', 'tipoAlerta'], 'GENERAL'),
        descripcion: getField(a, ['descripcion', 'description', 'desc'], 'Sin descripción'),
        dispositivo: getField(a, ['dispositivo', 'nombre_maquina', 'device', 'machine_name', 'nombreDispositivo'], 'Sin dispositivo'),
        severidad: getField(a, ['severidad', 'severity', 'nivel'], 'BAJA'),
        resuelta: getField(a, ['resuelta', 'resuelto', 'resolved', 'status'], false),
        fecha: getField(a, ['timestamp_alerta', 'fecha', 'fecha_alerta', 'createdAt', 'created_at'], new Date().toISOString()),
        valor: getField(a, ['valor', 'value', 'medicion'], null),
        umbral: getField(a, ['umbral', 'threshold', 'limite'], null),
        unidad: getField(a, ['unidad', 'unit', 'unidad_medida'], ''),
        id_empresa: getField(a, ['id_empresa', 'empresa_id', 'companyId'], null),
        // Guardar el objeto original por si necesitamos otros campos
        original: a
      }));

      console.log('📦 Alertas normalizadas:', alertasNormalizadas);
      
      setAlertas(alertasNormalizadas);
      setLastUpdate(new Date());
      setError(null);
    } catch (err) {
      console.error('❌ Error cargando alertas:', err);
      setError('No se pudieron cargar las alertas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarAlertas();
  }, []);

  // Actualización automática cada 30 segundos
  useEffect(() => {
    const interval = setInterval(() => {
      console.log('🔄 Actualizando alertas automáticamente...');
      cargarAlertas();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  // Filtrar alertas
  const alertasFiltradas = useMemo(() => {
    let filtradas = alertas.filter(alerta => {
      const coincideBusqueda = 
        alerta.descripcion.toLowerCase().includes(busqueda.toLowerCase()) ||
        alerta.tipo.toLowerCase().includes(busqueda.toLowerCase()) ||
        alerta.dispositivo.toLowerCase().includes(busqueda.toLowerCase());
      
      const coincideSeveridad = 
        filtroSeveridad === 'TODAS' || 
        alerta.severidad.toUpperCase() === filtroSeveridad;
      
      const estado = alerta.resuelta ? 'RESUELTA' : 'ACTIVA';
      const coincideEstado = 
        filtroEstado === 'TODOS' || 
        estado === filtroEstado;
      
      return coincideBusqueda && coincideSeveridad && coincideEstado;
    });

    // Ordenar
    filtradas.sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];
      
      if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return filtradas;
  }, [alertas, busqueda, filtroSeveridad, filtroEstado, sortConfig]);

  // Paginación
  const alertasPaginadas = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return alertasFiltradas.slice(startIndex, startIndex + itemsPerPage);
  }, [alertasFiltradas, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(alertasFiltradas.length / itemsPerPage);

  // Resetear a página 1 cuando cambian los filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [busqueda, filtroSeveridad, filtroEstado, itemsPerPage]);

  // Calcular estadísticas
  const totalActivas = alertas.filter(a => !a.resuelta).length;
  const totalCriticas = alertas.filter(a => a.severidad.toUpperCase() === 'CRITICA' && !a.resuelta).length;

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const getSeveridadIcon = (severidad) => {
    const sev = String(severidad).toUpperCase();
    if (sev === 'CRITICA') return faExclamationCircle;
    if (sev === 'ALTA') return faExclamationTriangle;
    if (sev === 'MEDIA') return faExclamationTriangle;
    return faInfoCircle;
  };

  const getSeveridadClass = (severidad) => {
    const sev = String(severidad).toLowerCase();
    if (sev === 'critica') return 'critica';
    if (sev === 'alta') return 'alta';
    if (sev === 'media') return 'media';
    return 'baja';
  };

  const getTipoIcon = (tipo) => {
    const t = String(tipo).toUpperCase();
    if (t === 'TEMPERATURA') return faThermometerHalf;
    if (t === 'VIBRACION') return faWaveSquare;
    if (t === 'PRESION') return faGaugeHigh;
    return faInfoCircle;
  };

  const formatFecha = (fecha) => {
    return new Date(fecha).toLocaleString('es-CO', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading && alertas.length === 0) {
    return (
      <div className="alertas-loading">
        <div className="alertas-spinner"></div>
        <p>Cargando alertas...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alertas-error">
        <p>️ {error}</p>
        <button onClick={cargarAlertas}>🔄 Reintentar</button>
      </div>
    );
  }

  return (
    <div className="alertas-page">
      {/* HEADER */}
      <div className="disp-header-card">
        <div className="disp-header-content">
          <div className="disp-header-icon">
            <FontAwesomeIcon icon={faBell} />
          </div>
          <div className="disp-header-info">
            <h1>Gestión de Alertas</h1>
            <p>
              Monitorea y gestiona las alertas del sistema
              <span className="last-update">
                <FontAwesomeIcon icon={faSync} className={loading ? 'spinning' : ''} />
                Actualizado: {lastUpdate.toLocaleTimeString()}
              </span>
            </p>
          </div>
          <div className="alertas-stats">
            <div className="stat-item stat-activas">
              <FontAwesomeIcon icon={faExclamationTriangle} />
              <span>{totalActivas} Activas</span>
            </div>
            <div className="stat-item stat-criticas">
              <FontAwesomeIcon icon={faExclamationCircle} />
              <span>{totalCriticas} Críticas</span>
            </div>
            <button className="btn-refresh" onClick={cargarAlertas} title="Actualizar ahora" disabled={loading}>
              <FontAwesomeIcon icon={faSync} />
            </button>
          </div>
        </div>
      </div>

      {/* FILTROS Y BÚSQUEDA */}
      <div className="alertas-filtros">
        <div className="alertas-buscador">
          <FontAwesomeIcon icon={faSearch} className="buscador-icono" />
          <input
            type="text"
            placeholder="Buscar por descripción, tipo o dispositivo..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          {busqueda && (
            <button className="btn-clear" onClick={() => setBusqueda('')} title="Limpiar búsqueda">
              <FontAwesomeIcon icon={faTimes} />
            </button>
          )}
        </div>
        
        <div className="alertas-filtros-group">
          <FontAwesomeIcon icon={faFilter} className="filtro-icono" />
          <select 
            value={filtroSeveridad} 
            onChange={(e) => setFiltroSeveridad(e.target.value)}
          >
            <option value="TODAS">Todas las severidades</option>
            <option value="CRITICA">Crítica</option>
            <option value="ALTA">Alta</option>
            <option value="MEDIA">Media</option>
            <option value="BAJA">Baja</option>
          </select>
          
          <select 
            value={filtroEstado} 
            onChange={(e) => setFiltroEstado(e.target.value)}
          >
            <option value="TODOS">Todos los estados</option>
            <option value="ACTIVA">Activas</option>
            <option value="RESUELTA">Resueltas</option>
          </select>
        </div>
      </div>

      {/* TABLA DE ALERTAS */}
      <div className="alertas-table-card">
        <div className="alertas-table-responsive">
          <table className="alertas-modern-table">
            <thead>
              <tr>
                <th>SEVERIDAD</th>
                <th onClick={() => handleSort('tipo')} className="sortable">
                  TIPO <FontAwesomeIcon icon={sortConfig.key === 'tipo' ? (sortConfig.direction === 'asc' ? faSortUp : faSortDown) : faSort} />
                </th>
                <th>DISPOSITIVO</th>
                <th>DESCRIPCIÓN</th>
                <th onClick={() => handleSort('fecha')} className="sortable">
                  FECHA <FontAwesomeIcon icon={sortConfig.key === 'fecha' ? (sortConfig.direction === 'asc' ? faSortUp : faSortDown) : faSort} />
                </th>
                <th>ESTADO</th>
              </tr>
            </thead>
            <tbody>
              {alertasPaginadas.map((alerta) => (
                <tr key={alerta.id} className={!alerta.resuelta ? 'alerta-activa' : 'alerta-resuelta'}>
                  <td>
                    <span className={`severidad-badge ${getSeveridadClass(alerta.severidad)}`}>
                      <FontAwesomeIcon icon={getSeveridadIcon(alerta.severidad)} />
                      {alerta.severidad}
                    </span>
                  </td>
                  <td>
                    <div className="tipo-alerta">
                      <FontAwesomeIcon icon={getTipoIcon(alerta.tipo)} className="tipo-icon" />
                      <span>{alerta.tipo}</span>
                    </div>
                  </td>
                  <td>
                    <div className="disp-equipo-cell">
                      <span className="disp-equipo-codigo">
                        <FontAwesomeIcon icon={faMicrochip} /> {alerta.dispositivo}
                      </span>
                      <span className="disp-equipo-id">ID: {alerta.id_dispositivo}</span>
                    </div>
                  </td>
                  <td className="descripcion-cell" title={alerta.descripcion}>
                    {alerta.descripcion}
                  </td>
                  <td>
                    <div className="fecha-cell">
                      <FontAwesomeIcon icon={faCalendar} />
                      {formatFecha(alerta.fecha)}
                    </div>
                  </td>
                  <td>
                    <span className={`estado-badge ${alerta.resuelta ? 'resuelta' : 'activa'}`}>
                      <FontAwesomeIcon icon={alerta.resuelta ? faCheckCircle : faExclamationTriangle} />
                      {alerta.resuelta ? 'RESUELTA' : 'ACTIVA'}
                    </span>
                  </td>
                </tr>
              ))}
              
              {alertasFiltradas.length === 0 && !loading && (
                <tr>
                  <td colSpan="6" className="empty-state">
                    <FontAwesomeIcon icon={faSearch} size="2x" />
                    <p>
                      {alertas.length === 0 
                        ? 'No hay alertas registradas.' 
                        : 'No se encontraron alertas con los filtros aplicados.'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINACIÓN */}
        {alertasFiltradas.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            onItemsPerPageChange={setItemsPerPage}
            totalItems={alertasFiltradas.length}
          />
        )}
      </div>
    </div>
  );
};

export default Alertas;