/* ============================================================
  FlotaTable.jsx — Gestión de tabla  Flota 
  INDUSYNC CONNECT
  ============================================================ */

import React, { useState, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faSearch, faEdit, faTrash, faSave, faTimes,
  faTruck, faBuilding, faMapMarkerAlt, faClock,
  faExclamationTriangle, faCheckCircle, faSpinner,
  faChevronLeft, faChevronRight, faAngleDoubleLeft, faAngleDoubleRight
} from '@fortawesome/free-solid-svg-icons';
import { formatFechaHora } from '../../utils/formatters';
import './FlotaTable.css';

const FlotaTable = ({ maquinasMudas, onRefresh }) => {
  const [busqueda, setBusqueda] = useState('');
  const [filtroUbicacion, setFiltroUbicacion] = useState('TODAS');
  const [maquinaEditando, setMaquinaEditando] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [guardando, setGuardando] = useState(false);
  
  // Estados para paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Función para calcular tiempo sin conectar
  const calcularTiempoSinConectar = (ultimaConexion) => {
    if (!ultimaConexion) return 'Nunca';
    const ahora = new Date();
    const ultima = new Date(ultimaConexion);
    const diffMs = ahora - ultima;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffDays > 0) return `${diffDays}d ${diffHours % 24}h`;
    if (diffHours > 0) return `${diffHours}h ${diffMins % 60}m`;
    return `${diffMins}m`;
  };

  // Obtener ubicaciones únicas para el filtro
  const ubicacionesUnicas = useMemo(() => {
    if (!maquinasMudas) return ['TODAS'];
    const ubicaciones = [...new Set(maquinasMudas.map(m => m.ubicacion_obra).filter(Boolean))];
    return ['TODAS', ...ubicaciones.sort()];
  }, [maquinasMudas]);

  // Filtrar máquinas
  const maquinasFiltradas = useMemo(() => {
    if (!maquinasMudas) return [];
    
    return maquinasMudas.filter(maquina => {
      const coincideBusqueda = 
        maquina.nombre_maquina?.toLowerCase().includes(busqueda.toLowerCase()) ||
        maquina.ubicacion_obra?.toLowerCase().includes(busqueda.toLowerCase()) ||
        maquina.id_dispositivo?.toLowerCase().includes(busqueda.toLowerCase()) ||
        maquina.nombre_empresa?.toLowerCase().includes(busqueda.toLowerCase());
      
      const coincideUbicacion = 
        filtroUbicacion === 'TODAS' || 
        maquina.ubicacion_obra === filtroUbicacion;
      
      return coincideBusqueda && coincideUbicacion;
    });
  }, [maquinasMudas, busqueda, filtroUbicacion]);

  // Calcular paginación
  const totalPages = Math.ceil(maquinasFiltradas.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const maquinasPaginadas = maquinasFiltradas.slice(startIndex, endIndex);

  // Resetear a página 1 cuando cambian los filtros
  React.useEffect(() => {
    setCurrentPage(1);
  }, [busqueda, filtroUbicacion, itemsPerPage]);

  // Funciones de navegación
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
  const totalSilenciosas = maquinasFiltradas.length;
  const criticas = maquinasFiltradas.filter(m => 
    calcularTiempoSinConectar(m.ultima_conexion).includes('d')
  ).length;
  const advertencia = totalSilenciosas - criticas;

  // Iniciar edición
  const handleEdit = (maquina) => {
    setMaquinaEditando(maquina.id_dispositivo);
    setEditForm({
      nombre_maquina: maquina.nombre_maquina,
      ubicacion_obra: maquina.ubicacion_obra,
      estado: maquina.estado
    });
  };

  // Cancelar edición
  const handleCancel = () => {
    setMaquinaEditando(null);
    setEditForm({});
  };

  // Guardar cambios
  const handleSave = async (idDispositivo) => {
    setGuardando(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:3000/api/admin/dispositivos/${idDispositivo}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(editForm)
      });

      if (!response.ok) throw new Error('Error al actualizar');
      
      alert('✅ Dispositivo actualizado correctamente');
      handleCancel();
      if (onRefresh) onRefresh();
    } catch (error) {
      console.error('Error guardando:', error);
      alert('❌ No se pudo actualizar el dispositivo');
    } finally {
      setGuardando(false);
    }
  };

  // Eliminar dispositivo
  const handleDelete = async (maquina) => {
    const confirmacion = window.confirm(`¿Estás seguro de eliminar "${maquina.nombre_maquina}"?`);
    if (!confirmacion) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:3000/api/admin/dispositivos/${maquina.id_dispositivo}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Error al eliminar');
      
      alert('✅ Dispositivo eliminado');
      if (onRefresh) onRefresh();
    } catch (error) {
      console.error('Error:', error);
      alert('❌ No se pudo eliminar');
    }
  };

  if (!maquinasMudas) {
    return (
      <div className="card">
        <div className="loading">Cargando flota...</div>
      </div>
    );
  }

  return (
    <section className="flota-container card">
      <div className="flota-header">
        <div className="flota-title">
          <h2>
            <FontAwesomeIcon icon={faTruck} className="section-icon" />
            Máquinas Silenciosas
          </h2>
          <span className="badge-warning">
            <FontAwesomeIcon icon={faClock} /> +30 min sin reportar
          </span>
        </div>
        
        {/* Buscador + Filtro de Ubicación */}
        <div className="flota-filtros">
          <div className="buscador-wrapper">
            <FontAwesomeIcon icon={faSearch} className="search-icon" />
            <input
              type="text"
              placeholder="Buscar por equipo, ubicación, empresa o ID..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="buscador-input"
            />
          </div>
          
          {/* Filtro de Ubicación (Sin icono) */}
          <select
            value={filtroUbicacion}
            onChange={(e) => setFiltroUbicacion(e.target.value)}
            className="filtro-select"
            title="Filtrar por ubicación"
          >
            {ubicacionesUnicas.map((ubicacion, index) => (
              <option key={index} value={ubicacion}>
                {ubicacion === 'TODAS' ? 'Todas las ubicaciones' : ubicacion}
              </option>
            ))}
          </select>
        </div>
      </div>

      {maquinasFiltradas.length === 0 ? (
        <div className="sin-resultados">
          <div className="sin-resultados-icon">
            <FontAwesomeIcon icon={faCheckCircle} size="3x" />
          </div>
          <p>Toda la flota está reportando con normalidad</p>
        </div>
      ) : (
        <>
          <div className="tabla-responsive">
            <table className="flota-tabla">
              <thead>
                <tr>
                  <th>Equipo</th>
                  <th>Empresa</th>
                  <th>Ubicación</th>
                  <th>Última Conexión</th>
                  <th>Tiempo</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {maquinasPaginadas.map((m) => {
                  const tiempo = calcularTiempoSinConectar(m.ultima_conexion);
                  const esCritico = tiempo.includes('d');
                  
                  return (
                    <tr key={m.id_dispositivo} className={esCritico ? 'critico' : ''}>
                      <td>
                        {maquinaEditando === m.id_dispositivo ? (
                          <input
                            type="text"
                            value={editForm.nombre_maquina}
                            onChange={(e) => setEditForm({...editForm, nombre_maquina: e.target.value})}
                            className="form-input"
                          />
                        ) : (
                          <div>
                            <div className="equipo-nombre">{m.nombre_maquina}</div>
                            <div className="equipo-id">{m.id_dispositivo}</div>
                          </div>
                        )}
                      </td>
                      
                      <td>
                        <div className="empresa-info">
                          <span className="empresa-nombre">
                            <FontAwesomeIcon icon={faBuilding} className="empresa-icon" />
                            {m.nombre_empresa || 'Sin asignar'}
                          </span>
                          {m.nit && <span className="empresa-nit">NIT: {m.nit}</span>}
                        </div>
                      </td>
                      
                      <td>
                        {maquinaEditando === m.id_dispositivo ? (
                          <input
                            type="text"
                            value={editForm.ubicacion_obra}
                            onChange={(e) => setEditForm({...editForm, ubicacion_obra: e.target.value})}
                            className="form-input"
                          />
                        ) : (
                          <div className="ubicacion-cell">
                            <FontAwesomeIcon icon={faMapMarkerAlt} className="ubicacion-icon" />
                            {m.ubicacion_obra}
                          </div>
                        )}
                      </td>
                      
                      <td>{formatFechaHora(m.ultima_conexion)}</td>
                      
                      <td>
                        <span className={`tiempo ${esCritico ? 'critico' : 'advertencia'}`}>
                          {esCritico && <FontAwesomeIcon icon={faExclamationTriangle} className="tiempo-icon" />}
                          {tiempo}
                        </span>
                      </td>
                      
                      <td>
                        {maquinaEditando === m.id_dispositivo ? (
                          <div className="action-buttons">
                            <button 
                              className="btn-guardar" 
                              onClick={() => handleSave(m.id_dispositivo)}
                              disabled={guardando}
                            >
                              <FontAwesomeIcon icon={guardando ? faSpinner : faSave} spin={guardando} />
                              {guardando ? ' Guardando...' : ' Guardar'}
                            </button>
                            <button 
                              className="btn-cancelar" 
                              onClick={handleCancel}
                              disabled={guardando}
                            >
                              <FontAwesomeIcon icon={faTimes} />
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="action-buttons">
                            <button 
                              className="btn-editar" 
                              onClick={() => handleEdit(m)} 
                              title="Editar"
                            >
                              <FontAwesomeIcon icon={faEdit} />
                            </button>
                            <button 
                              className="btn-eliminar" 
                              onClick={() => handleDelete(m)} 
                              title="Eliminar"
                            >
                              <FontAwesomeIcon icon={faTrash} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Controles de paginación */}
          {totalPages > 1 && (
            <div className="pagination-container">
              <div className="pagination-info">
                Mostrando {startIndex + 1} - {Math.min(endIndex, totalSilenciosas)} de {totalSilenciosas} máquinas
              </div>
              
              <div className="pagination-controls">
                <div className="items-per-page">
                  <label>Registros:</label>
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
        </>
      )}

      {/* Resumen estadístico */}
      <div className="flota-resumen">
        <div className="resumen-item">
          <span className="resumen-label">Total:</span>
          <span className="resumen-valor">{totalSilenciosas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Críticas (&gt;24h):</span>
          <span className="resumen-valor critico">
            <FontAwesomeIcon icon={faExclamationTriangle} /> {criticas}
          </span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Advertencia:</span>
          <span className="resumen-valor advertencia">{advertencia}</span>
        </div>
      </div>
    </section>
  );
};

export default FlotaTable;