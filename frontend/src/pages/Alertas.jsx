/* ============================================================
  Alertas.jsx — Gestión de Alertas para ADMIN_EMPRESA 
  INDUSYNC CONNECT - Versión con Paginación y Tiempo Real
  ============================================================ */

import React, { useState, useEffect, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faBell, faSearch, faExclamationTriangle, faExclamationCircle, 
  faInfoCircle, faCheckCircle, faFilter, faTimes, faCalendar,
  faSort, faSortUp, faSortDown, faThermometerHalf, faWaveSquare, faGaugeHigh,
  faChevronLeft, faChevronRight, faAngleDoubleLeft, faAngleDoubleRight, faSync
} from '@fortawesome/free-solid-svg-icons';
import './Alertas.css';

const Alertas = () => {
  const [alertas, setAlertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtroSeveridad, setFiltroSeveridad] = useState('TODAS');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [sortConfig, setSortConfig] = useState({ key: 'fecha', direction: 'desc' });
  
  // Estados para paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  // Datos de ejemplo iniciales
  useEffect(() => {
    const mockAlertas = [
      {
        id: 1,
        tipo: 'TEMPERATURA',
        descripcion: 'SOBRECALENTAMIENTO detectado',
        dispositivo: 'Bomba Putzmeister M-360',
        severidad: 'MEDIA',
        resuelta: false,
        fecha: '2026-09-14T12:42:00',
        id_empresa: 1
      },
      {
        id: 2,
        tipo: 'TEMPERATURA',
        descripcion: 'SOBRECALENTAMIENTO detectado',
        dispositivo: 'Bomba Putzmeister M-360',
        severidad: 'MEDIA',
        resuelta: true,
        fecha: '2026-09-13T18:03:00',
        id_empresa: 1
      },
      {
        id: 3,
        tipo: 'TEMPERATURA',
        descripcion: 'SOBRECALENTAMIENTO detectado',
        dispositivo: 'Bomba Putzmeister M-360',
        severidad: 'MEDIA',
        resuelta: true,
        fecha: '2026-09-13T18:02:00',
        id_empresa: 1
      },
      {
        id: 4,
        tipo: 'VIBRACION',
        descripcion: 'Vibración fuera de rango',
        dispositivo: 'Bomba Putzmeister M-360',
        severidad: 'MEDIA',
        resuelta: true,
        fecha: '2026-09-13T18:00:00',
        id_empresa: 1
      },
      {
        id: 5,
        tipo: 'VIBRACION',
        descripcion: 'Vibración fuera de rango',
        dispositivo: 'Bomba Putzmeister M-360',
        severidad: 'MEDIA',
        resuelta: true,
        fecha: '2026-09-13T17:59:00',
        id_empresa: 1
      },
      {
        id: 6,
        tipo: 'PRESION',
        descripcion: 'Umbral de PRESIÓN superado',
        dispositivo: 'Bomba Putzmeister M-360',
        severidad: 'MEDIA',
        resuelta: true,
        fecha: '2026-09-13T17:59:00',
        id_empresa: 1
      },
      // Agregar más alertas de ejemplo para probar paginación
      ...Array.from({ length: 25 }, (_, i) => ({
        id: i + 7,
        tipo: ['TEMPERATURA', 'VIBRACION', 'PRESION', 'CORRIENTE'][Math.floor(Math.random() * 4)],
        descripcion: ['SOBRECALENTAMIENTO detectado', 'Vibración fuera de rango', 'Umbral superado', 'Corriente anormal'][Math.floor(Math.random() * 4)],
        dispositivo: `Bomba Putzmeister M-${360 + Math.floor(i / 5)}`,
        severidad: ['MEDIA', 'ALTA', 'CRITICA', 'BAJA'][Math.floor(Math.random() * 4)],
        resuelta: Math.random() > 0.3,
        fecha: new Date(Date.now() - Math.floor(Math.random() * 7 * 24 * 60 * 60 * 1000)).toISOString(),
        id_empresa: 1
      }))
    ];

    setTimeout(() => {
      setAlertas(mockAlertas);
      setLoading(false);
      setLastUpdate(new Date());
    }, 500);
  }, []);

  // 🔔 SIMULACIÓN DE TIEMPO REAL - Actualizar cada 30 segundos
  useEffect(() => {
    const interval = setInterval(() => {
      // Simular nueva alerta aleatoria
      if (Math.random() > 0.7) {
        const nuevaAlerta = {
          id: Date.now(),
          tipo: ['TEMPERATURA', 'VIBRACION', 'PRESION'][Math.floor(Math.random() * 3)],
          descripcion: 'Nueva alerta detectada automáticamente',
          dispositivo: `Bomba Putzmeister M-${360 + Math.floor(Math.random() * 5)}`,
          severidad: ['MEDIA', 'ALTA', 'CRITICA'][Math.floor(Math.random() * 3)],
          resuelta: false,
          fecha: new Date().toISOString(),
          id_empresa: 1
        };
        
        setAlertas(prev => [nuevaAlerta, ...prev]);
        setLastUpdate(new Date());
      }
    }, 30000); // Actualizar cada 30 segundos

    return () => clearInterval(interval);
  }, []);

  // Función para recargar manualmente
  const handleRefresh = () => {
    setLoading(true);
    setTimeout(() => {
      setLastUpdate(new Date());
      setLoading(false);
    }, 1000);
  };

  // Filtrar alertas
  const alertasFiltradas = useMemo(() => {
    let filtradas = alertas.filter(alerta => {
      const coincideBusqueda = 
        alerta.descripcion.toLowerCase().includes(busqueda.toLowerCase()) ||
        alerta.tipo.toLowerCase().includes(busqueda.toLowerCase()) ||
        alerta.dispositivo.toLowerCase().includes(busqueda.toLowerCase());
      
      const coincideSeveridad = 
        filtroSeveridad === 'TODAS' || 
        alerta.severidad === filtroSeveridad;
      
      const coincideEstado = 
        filtroEstado === 'TODOS' || 
        (filtroEstado === 'ACTIVAS' && !alerta.resuelta) ||
        (filtroEstado === 'RESUELTAS' && alerta.resuelta);
      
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

  // 🔢 PAGINACIÓN
  const totalPages = Math.ceil(alertasFiltradas.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const alertasPaginadas = alertasFiltradas.slice(startIndex, endIndex);

  // Resetear a página 1 cuando cambian los filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [busqueda, filtroSeveridad, filtroEstado, itemsPerPage]);

  // Funciones de navegación de paginación
  const goToPage = (page) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  const goToPrevious = () => {
    goToPage(currentPage - 1);
  };

  const goToNext = () => {
    goToPage(currentPage + 1);
  };

  const goToFirst = () => {
    goToPage(1);
  };

  const goToLast = () => {
    goToPage(totalPages);
  };

  // Generar números de página
  const getPaginationNumbers = () => {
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

  // Calcular estadísticas
  const totalActivas = alertas.filter(a => !a.resuelta).length;
  const totalCriticas = alertas.filter(a => a.severidad === 'CRITICA' && !a.resuelta).length;

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const getSeveridadIcon = (severidad) => {
    switch(severidad) {
      case 'CRITICA': return faExclamationCircle;
      case 'ALTA': return faExclamationTriangle;
      case 'MEDIA': return faExclamationTriangle;
      default: return faInfoCircle;
    }
  };

  const getSeveridadClass = (severidad) => {
    return `severidad-${severidad.toLowerCase()}`;
  };

  const getTipoIcon = (tipo) => {
    switch(tipo) {
      case 'TEMPERATURA': return faThermometerHalf;
      case 'VIBRACION': return faWaveSquare;
      case 'PRESION': return faGaugeHigh;
      default: return faInfoCircle;
    }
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

  if (loading) {
    return (
      <div className="cargando">
        <div className="spinner"></div>
        <p>Cargando alertas...</p>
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
            <button className="btn-refresh" onClick={handleRefresh} title="Actualizar ahora">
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
                      {alerta.resuelta ? 'RESUELTA' : 'ACTIVA'}
                    </span>
                  </td>
                </tr>
              ))}
              
              {alertasFiltradas.length === 0 && (
                <tr>
                  <td colSpan="6" className="empty-state">
                    <FontAwesomeIcon icon={faSearch} size="2x" />
                    <p>No hay alertas que coincidan con los filtros</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* 🔢 CONTROLES DE PAGINACIÓN */}
        {totalPages > 1 && (
          <div className="pagination-container">
            <div className="pagination-info">
              Mostrando {startIndex + 1} - {Math.min(endIndex, alertasFiltradas.length)} de {alertasFiltradas.length} alertas
            </div>
            
            <div className="pagination-controls">
              <div className="items-per-page">
                <label>Registros por página:</label>
                <select 
                  value={itemsPerPage} 
                  onChange={(e) => setItemsPerPage(Number(e.target.value))}
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>
              
              <div className="pagination-buttons">
                <button 
                  className="pagination-btn" 
                  onClick={goToFirst} 
                  disabled={currentPage === 1}
                  title="Primera página"
                >
                  <FontAwesomeIcon icon={faAngleDoubleLeft} />
                </button>
                <button 
                  className="pagination-btn" 
                  onClick={goToPrevious} 
                  disabled={currentPage === 1}
                  title="Página anterior"
                >
                  <FontAwesomeIcon icon={faChevronLeft} />
                </button>
                
                {getPaginationNumbers().map(page => (
                  <button
                    key={page}
                    className={`pagination-btn ${currentPage === page ? 'active' : ''}`}
                    onClick={() => goToPage(page)}
                  >
                    {page}
                  </button>
                ))}
                
                <button 
                  className="pagination-btn" 
                  onClick={goToNext} 
                  disabled={currentPage === totalPages}
                  title="Página siguiente"
                >
                  <FontAwesomeIcon icon={faChevronRight} />
                </button>
                <button 
                  className="pagination-btn" 
                  onClick={goToLast} 
                  disabled={currentPage === totalPages}
                  title="Última página"
                >
                  <FontAwesomeIcon icon={faAngleDoubleRight} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Alertas;