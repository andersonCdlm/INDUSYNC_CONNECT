/* ============================================================
  SuscripcionesTable.jsx — Gestión de Suscripciones
  INDUSYNC CONNECT
  ============================================================ */

import React, { useState, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faSearch, faSave, faTimes, faEdit, 
  faLock, faUnlock, faCheck, faBuilding,
  faSpinner, faChevronLeft, faChevronRight,
  faAngleDoubleLeft, faAngleDoubleRight
} from '@fortawesome/free-solid-svg-icons';
import { formatoCOP } from '../../utils/formatters';
import { updateEmpresa } from '../../services/adminApi';
import './SuscripcionesTable.css';

const SuscripcionesTable = ({ empresas, onCambio }) => {
  const [editandoId, setEditandoId] = useState(null);
  const [editForm, setEditForm] = useState({ plan: '', precio_mensual: '', estado_suscripcion: '' });
  const [guardando, setGuardando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  
  // Estados para paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const iniciarEdicion = (empresa) => {
    setEditandoId(empresa.id_empresa);
    setEditForm({
      plan: empresa.plan || '',
      precio_mensual: empresa.precio_mensual ?? '',
      estado_suscripcion: empresa.estado_suscripcion || 'ACTIVA'
    });
  };

  const cancelarEdicion = () => {
    setEditandoId(null);
    setEditForm({ plan: '', precio_mensual: '', estado_suscripcion: '' });
  };

  const guardarEdicion = async (idEmpresa) => {
    setGuardando(true);
    try {
      await updateEmpresa(idEmpresa, {
        plan: editForm.plan,
        precio_mensual: Number(editForm.precio_mensual) || 0,
        estado_suscripcion: editForm.estado_suscripcion
      });
      alert('✅ Suscripción actualizada correctamente');
      cancelarEdicion();
      if (onCambio) onCambio();
    } catch (err) {
      console.error('Error guardando:', err);
      alert('❌ No se pudo guardar el cambio');
    } finally {
      setGuardando(false);
    }
  };

  const alternarEstado = async (empresa) => {
    const confirmacion = window.confirm(
      `¿${empresa.estado_suscripcion === 'ACTIVA' ? 'Desactivar' : 'Activar'} la suscripción de "${empresa.nombre_empresa}"?`
    );
    if (!confirmacion) return;

    const nuevoEstado = empresa.estado_suscripcion === 'ACTIVA' ? 'CERRADA' : 'ACTIVA';
    try {
      await updateEmpresa(empresa.id_empresa, { estado_suscripcion: nuevoEstado });
      alert(`✅ Suscripción ${nuevoEstado === 'ACTIVA' ? 'activada' : 'desactivada'}`);
      if (onCambio) onCambio();
    } catch (err) {
      console.error('Error:', err);
      alert(' No se pudo cambiar el estado');
    }
  };

  const empresasFiltradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return empresas.filter((e) => {
      const coincideTexto =
        !texto ||
        e.nombre_empresa?.toLowerCase().includes(texto) ||
        e.plan?.toLowerCase().includes(texto);
      const coincideEstado =
        filtroEstado === 'TODOS' || e.estado_suscripcion === filtroEstado;
      return coincideTexto && coincideEstado;
    });
  }, [empresas, busqueda, filtroEstado]);

  // Calcular paginación
  const totalPages = Math.ceil(empresasFiltradas.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const empresasPaginadas = empresasFiltradas.slice(startIndex, endIndex);

  // Resetear a página 1 cuando cambian los filtros
  React.useEffect(() => {
    setCurrentPage(1);
  }, [busqueda, filtroEstado, itemsPerPage]);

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

  // Estadísticas
  const totalEmpresas = empresasFiltradas.length;
  const activas = empresasFiltradas.filter(e => e.estado_suscripcion === 'ACTIVA').length;
  const cerradas = totalEmpresas - activas;
  const mrrTotal = empresasFiltradas
    .filter(e => e.estado_suscripcion === 'ACTIVA')
    .reduce((sum, e) => sum + (Number(e.precio_mensual) || 0), 0);

  if (!empresas) {
    return <div className="card"><div className="loading">Cargando suscripciones...</div></div>;
  }

  return (
    <section className="suscripciones-container card">
      <div className="suscripciones-header">
        <div className="suscripciones-title">
          <h2><FontAwesomeIcon icon={faBuilding} className="section-icon" /> Empresas y Suscripciones</h2>
          <span className="badge-total">{totalEmpresas} empresas</span>
        </div>
        
        <div className="suscripciones-filtros">
          <div className="buscador-wrapper">
            <FontAwesomeIcon icon={faSearch} className="search-icon" />
            <input
              type="text"
              placeholder="Buscar por empresa o plan..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="buscador-input"
            />
          </div>
          
          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="filtro-select"
          >
            <option value="TODOS">Todos los estados</option>
            <option value="ACTIVA">Activas</option>
            <option value="CERRADA">Cerradas</option>
          </select>
        </div>
      </div>

      {empresasFiltradas.length === 0 ? (
        <div className="sin-resultados">
          <div className="sin-resultados-icon">
            <FontAwesomeIcon icon={faBuilding} size="3x" />
          </div>
          <p>No se encontraron empresas con los filtros aplicados</p>
        </div>
      ) : (
        <>
          <div className="tabla-responsive">
            <table className="suscripciones-tabla">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>Plan</th>
                  <th>Estado</th>
                  <th>Renovación</th>
                  <th>Mensualidad</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {empresasPaginadas.map((e) => {
                  const enEdicion = editandoId === e.id_empresa;
                  const esActiva = e.estado_suscripcion === 'ACTIVA';
                  
                  return (
                    <tr key={e.id_empresa} className={!esActiva ? 'inactiva' : ''}>
                      <td>
                        <div className="empresa-info">
                          <span className="empresa-nombre">{e.nombre_empresa}</span>
                          {e.nit && <span className="empresa-nit">NIT: {e.nit}</span>}
                        </div>
                      </td>

                      <td>
                        {enEdicion ? (
                          <select
                            value={editForm.plan}
                            onChange={(ev) => setEditForm({ ...editForm, plan: ev.target.value })}
                            className="form-select"
                          >
                            <option value="BASICO">BÁSICO</option>
                            <option value="PROFESIONAL">PROFESIONAL</option>
                            <option value="CORPORATIVO">CORPORATIVO</option>
                          </select>
                        ) : (
                          <span className={`badge-plan ${e.plan?.toLowerCase() || ''}`}>
                            {e.plan || '—'}
                          </span>
                        )}
                      </td>

                      <td>
                        {enEdicion ? (
                          <select
                            value={editForm.estado_suscripcion}
                            onChange={(ev) => setEditForm({...editForm, estado_suscripcion: ev.target.value})}
                            className="form-select"
                          >
                            <option value="ACTIVA">ACTIVA</option>
                            <option value="CERRADA">CERRADA</option>
                          </select>
                        ) : (
                          <button
                            type="button"
                            className={`pill ${esActiva ? 'activo' : 'inactivo'}`}
                            onClick={() => alternarEstado(e)}
                            title="Clic para cambiar estado"
                          >
                            <FontAwesomeIcon icon={esActiva ? faCheck : faTimes} />
                            {esActiva ? ' ACTIVA' : ' CERRADA'}
                          </button>
                        )}
                      </td>

                      <td>
                        {enEdicion ? (
                          <input
                            type="date"
                            value={editForm.fecha_renovacion || e.fecha_renovacion?.split('T')[0] || ''}
                            onChange={(ev) => setEditForm({...editForm, fecha_renovacion: ev.target.value})}
                            className="form-input"
                          />
                        ) : (
                          <span className="fecha">
                            {e.fecha_renovacion ? new Date(e.fecha_renovacion).toLocaleDateString('es-CO') : '—'}
                          </span>
                        )}
                      </td>

                      <td>
                        {enEdicion ? (
                          <input
                            type="number"
                            value={editForm.precio_mensual}
                            onChange={(ev) => setEditForm({ ...editForm, precio_mensual: ev.target.value })}
                            className="form-input"
                          />
                        ) : (
                          <span className="monto">{formatoCOP(e.precio_mensual)}</span>
                        )}
                      </td>

                      <td>
                        {enEdicion ? (
                          <div className="action-buttons">
                            <button
                              type="button"
                              className="btn-guardar"
                              onClick={() => guardarEdicion(e.id_empresa)}
                              disabled={guardando}
                            >
                              <FontAwesomeIcon icon={guardando ? faSpinner : faSave} spin={guardando} />
                              {guardando ? ' Guardando...' : ' Guardar'}
                            </button>
                            <button
                              type="button"
                              className="btn-cancelar"
                              onClick={cancelarEdicion}
                              disabled={guardando}
                            >
                              <FontAwesomeIcon icon={faTimes} />
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="action-buttons">
                            <button
                              type="button"
                              className="btn-editar"
                              onClick={() => iniciarEdicion(e)}
                              title="Editar suscripción"
                            >
                              <FontAwesomeIcon icon={faEdit} />
                              Editar
                            </button>
                            <button
                              type="button"
                              className={esActiva ? 'btn-desactivar' : 'btn-activar'}
                              onClick={() => alternarEstado(e)}
                              title={esActiva ? 'Desactivar' : 'Activar'}
                            >
                              <FontAwesomeIcon icon={esActiva ? faLock : faUnlock} />
                              {esActiva ? 'Desactivar' : 'Activar'}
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
                Mostrando {startIndex + 1} - {Math.min(endIndex, totalEmpresas)} de {totalEmpresas} empresas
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
      <div className="suscripciones-resumen">
        <div className="resumen-item">
          <span className="resumen-label">Total Empresas:</span>
          <span className="resumen-valor">{totalEmpresas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Suscripciones Activas:</span>
          <span className="resumen-valor activo">{activas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Suscripciones Cerradas:</span>
          <span className="resumen-valor inactivo">{cerradas}</span>
        </div>
        <div className="resumen-item destacado">
          <span className="resumen-label">MRR Total:</span>
          <span className="resumen-valor">{formatoCOP(mrrTotal)}</span>
        </div>
      </div>
    </section>
  );
};

export default SuscripcionesTable;