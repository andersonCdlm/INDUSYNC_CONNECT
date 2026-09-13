/* ============================================================
  Alertas.jsx — Gestión de Alertas para ADMIN_EMPRESA y ADMIN_GENERAL 
  INDUSYNC CONNECT
  ============================================================ */

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faBell, faSearch, faExclamationTriangle, faExclamationCircle, 
  faInfoCircle, faCheckCircle, faFilter, faTimes, faCalendar,
  faSort, faSortUp, faSortDown
} from '@fortawesome/free-solid-svg-icons'; 
import './Alertas.css';

const API_MANAGE = 'http://localhost:3000';

// Componente de Paginación Reutilizable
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
    <div className="alertas-pagination">
      <div className="alertas-pagination-info">
        Mostrando {Math.min((currentPage - 1) * itemsPerPage + 1, totalItems)} - {Math.min(currentPage * itemsPerPage, totalItems)} de {totalItems} alertas
      </div>
      <div className="alertas-pagination-controls">
        <div className="alertas-items-per-page">
          <label>Alertas:</label>
          <select value={itemsPerPage} onChange={(e) => onItemsPerPageChange(Number(e.target.value))}>
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
        </div>
        <div className="alertas-pagination-buttons">
          <button className="alertas-page-btn" onClick={() => onPageChange(1)} disabled={currentPage === 1}>«</button>
          <button className="alertas-page-btn" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}>‹</button>
          {getPages().map(page => (
            <button key={page} className={`alertas-page-btn ${currentPage === page ? 'active' : ''}`} onClick={() => onPageChange(page)}>{page}</button>
          ))}
          <button className="alertas-page-btn" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages}>›</button>
          <button className="alertas-page-btn" onClick={() => onPageChange(totalPages)} disabled={currentPage === totalPages}>»</button>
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
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortConfig, setSortConfig] = useState({ key: 'fecha', direction: 'desc' });

  useEffect(() => {
    cargarAlertas();
  }, []);

  const cargarAlertas = async () => {
    const token = localStorage.getItem('token');
    
    try {
      setLoading(true);
      console.log('🔔 Cargando alertas desde backend...');
      
      const response = await axios.get(`${API_MANAGE}/api/alerts`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      console.log('✅ Respuesta del backend:', response.data);
      
      let data = response.data.data || response.data;
      if (!Array.isArray(data)) data = [];
      
      // Normalizar exactamente como lo devuelve el backend
      const alertasNormalizadas = data.map(a => ({
        id: a.id,
        tipo: a.tipo || 'General',
        descripcion: a.descripcion || 'Sin descripción',
        dispositivo: a.dispositivo || `ID: ${a.id_dispositivo || '?'}`,
        severidad: (a.severidad || 'BAJA').toUpperCase(),
        resuelta: a.resuelto === true || a.resuelto === 'true' || a.resuelto === 1, // Backend usa 'resuelto'
        fecha: a.fecha,
        id_empresa: a.id_empresa
      }));
      
      setAlertas(alertasNormalizadas);
    } catch (error) {
      console.error('❌ Error cargando alertas:', error);
      if (error.response?.status === 401) {
        console.error('⚠️ Token inválido o expirado. Por favor, inicia sesión nuevamente.');
      }
      setAlertas([]);
    } finally {
      setLoading(false);
    }
  };

  // Filtrar y ordenar alertas
  const alertasFiltradas = useMemo(() => {
    let filtradas = alertas.filter(a => {
      const coincideBusqueda = 
        (a.descripcion || '').toLowerCase().includes(busqueda.toLowerCase()) ||
        (a.tipo || '').toLowerCase().includes(busqueda.toLowerCase()) ||
        (a.dispositivo || '').toLowerCase().includes(busqueda.toLowerCase());
      
      const coincideSeveridad = filtroSeveridad === 'TODAS' || a.severidad === filtroSeveridad.toUpperCase();
      
      const coincideEstado = filtroEstado === 'TODOS' || 
        (filtroEstado === 'ACTIVAS' && !a.resuelta) ||
        (filtroEstado === 'RESUELTAS' && a.resuelta);
      
      return coincideBusqueda && coincideSeveridad && coincideEstado;
    });

    // Ordenar
    filtradas.sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];
      
      if (!aValue) return 1;
      if (!bValue) return -1;
      
      if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return filtradas;
  }, [alertas, busqueda, filtroSeveridad, filtroEstado, sortConfig]);

  // Paginar
  const alertasPaginadas = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return alertasFiltradas.slice(startIndex, startIndex + itemsPerPage);
  }, [alertasFiltradas, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(alertasFiltradas.length / itemsPerPage);

  useEffect(() => { 
    setCurrentPage(1); 
  }, [busqueda, filtroSeveridad, filtroEstado, itemsPerPage]);

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const getSeveridadIcon = (severidad) => {
    switch (severidad) {
      case 'CRITICA': return faExclamationCircle;
      case 'ALTA': return faExclamationTriangle;
      case 'MEDIA': return faExclamationTriangle;
      default: return faInfoCircle;
    }
  };

  const getSeveridadClass = (severidad) => {
    return 'severidad-' + severidad.toLowerCase();
  };

  const formatFecha = (fecha) => {
    if (!fecha) return '—';
    try {
      return new Date(fecha).toLocaleString('es-CO', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (e) {
      return String(fecha);
    }
  };

  if (loading) return <div className="cargando"><div className="spinner"></div><p>Cargando alertas...</p></div>;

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
            <p>Monitorea y gestiona las alertas del sistema</p>
          </div>
          <div className="alertas-stats">
            <div className="stat-item stat-activas">
              <FontAwesomeIcon icon={faExclamationTriangle} />
              <span>{alertas.filter(a => !a.resuelta).length} Activas</span>
            </div>
            <div className="stat-item stat-criticas">
              <FontAwesomeIcon icon={faExclamationCircle} />
              <span>{alertas.filter(a => a.severidad === 'CRITICA' && !a.resuelta).length} Críticas</span>
            </div>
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
          <select value={filtroSeveridad} onChange={(e) => setFiltroSeveridad(e.target.value)}>
            <option value="TODAS">Todas las severidades</option>
            <option value="CRITICA">Crítica</option>
            <option value="ALTA">Alta</option>
            <option value="MEDIA">Media</option>
            <option value="BAJA">Baja</option>
          </select>
          
          <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="TODOS">Todos los estados</option>
            <option value="ACTIVAS">Activas</option>
            <option value="RESUELTAS">Resueltas</option>
          </select>
        </div>
      </div>

      {/* TABLA DE ALERTAS */}
      <div className="alertas-table-card">
        <div className="alertas-table-responsive">
          <table className="alertas-modern-table">
            <thead>
              <tr>
                <th>Severidad</th>
                <th onClick={() => handleSort('tipo')} className="sortable">
                  Tipo <FontAwesomeIcon icon={sortConfig.key === 'tipo' ? (sortConfig.direction === 'asc' ? faSortUp : faSortDown) : faSort} />
                </th>
                <th>Dispositivo</th>
                <th>Descripción</th>
                <th onClick={() => handleSort('fecha')} className="sortable">
                  Fecha <FontAwesomeIcon icon={sortConfig.key === 'fecha' ? (sortConfig.direction === 'asc' ? faSortUp : faSortDown) : faSort} />
                </th>
                <th>Estado</th>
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
                  <td>{alerta.tipo}</td>
                  <td>{alerta.dispositivo}</td>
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
                      {alerta.resuelta ? 'Resuelta' : 'Activa'}
                    </span>
                  </td>
                </tr>
              ))}
              
              {alertasPaginadas.length === 0 && (
                <tr>
                  <td colSpan="6" className="empty-state">
                    <FontAwesomeIcon icon={faCheckCircle} size="3x" />
                    <p>No hay alertas que mostrar</p>
                    <small>
                      {alertas.length === 0 ? 'No hay alertas registradas' : 'No hay alertas con los filtros aplicados'}
                    </small>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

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