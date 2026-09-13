/* ============================================================
  FacturacionTable.jsx — Gestión de Facturación 
  INDUSYNC CONNECT
  ============================================================ */

import React, { useState, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faSearch, faEdit, faSave, faTimes, faCheck,
  faEnvelope, faCreditCard, faExclamationTriangle,
  faSpinner, faBuilding, faDollarSign, faCalendar,
  faCheckCircle, faTimesCircle, faClock,
  faChevronLeft, faChevronRight, faAngleDoubleLeft, faAngleDoubleRight
} from '@fortawesome/free-solid-svg-icons';
import { formatoCOP } from '../../utils/formatters';
import './FacturacionTable.css';

const FacturacionTable = ({ facturacionRiesgo, onRefresh }) => {
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [editandoId, setEditandoId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [guardando, setGuardando] = useState(false);
  
  // Estados para paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  console.log('📊 Facturación recibida:', facturacionRiesgo);

  // Filtrar facturas
  const facturasFiltradas = useMemo(() => {
    if (!facturacionRiesgo || !Array.isArray(facturacionRiesgo)) return [];

    return facturacionRiesgo.filter(factura => {
      const coincideBusqueda = 
        factura.nombre_empresa?.toLowerCase().includes(busqueda.toLowerCase()) ||
        factura.monto?.toString().includes(busqueda) ||
        factura.metodo_pago?.toLowerCase().includes(busqueda.toLowerCase());
      
      const coincideEstado = 
        filtroEstado === 'TODOS' || 
        factura.estado?.toUpperCase() === filtroEstado;
      
      return coincideBusqueda && coincideEstado;
    });
  }, [facturacionRiesgo, busqueda, filtroEstado]);

  // Calcular paginación
  const totalPages = Math.ceil(facturasFiltradas.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const facturasPaginadas = facturasFiltradas.slice(startIndex, endIndex);

  // ✅ CORREGIDO: Resetear a página 1 cuando cambian los filtros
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

  // Calcular estadísticas
  const totalFacturas = facturasFiltradas.length;
  const montoTotal = facturasFiltradas.reduce((sum, f) => sum + (Number(f.monto) || 0), 0);
  const pendientes = facturasFiltradas.filter(f => f.estado === 'PENDIENTE').length;
  const fallidas = facturasFiltradas.filter(f => f.estado === 'FALLIDA').length;
  const pagadas = facturasFiltradas.filter(f => f.estado === 'PAGADA').length;

  // Iniciar edición
  const iniciarEdicion = (factura) => {
    setEditandoId(factura.id_factura);
    setEditForm({
      estado: factura.estado,
      monto: factura.monto,
      fecha: factura.fecha?.split('T')[0] || ''
    });
  };

  // Cancelar edición
  const cancelarEdicion = () => {
    setEditandoId(null);
    setEditForm({});
  };

  // Guardar cambios
  const guardarEdicion = async (idFactura) => {
    setGuardando(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:3000/api/admin/facturas/${idFactura}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(editForm)
      });

      if (!response.ok) throw new Error('Error al actualizar');
      
      alert('✅ Factura actualizada correctamente');
      cancelarEdicion();
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Error guardando:', err);
      alert('❌ No se pudo actualizar la factura');
    } finally {
      setGuardando(false);
    }
  };

  // Marcar como pagada
  const marcarComoPagada = async (idFactura) => {
    const confirmacion = window.confirm('¿Estás seguro de marcar esta factura como PAGADA?');
    if (!confirmacion) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:3000/api/admin/facturas/${idFactura}/pagar`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) throw new Error('Error al marcar como pagada');
      
      alert('✅ Factura marcada como PAGADA');
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Error:', err);
      alert('❌ No se pudo actualizar el estado');
    }
  };

  // Enviar recordatorio
  const enviarRecordatorio = async (factura) => {
    const mensaje = ` RECORDATORIO DE PAGO\n\n` +
      `Empresa: ${factura.nombre_empresa}\n` +
      `Monto: ${formatoCOP(factura.monto)}\n` +
      `Fecha: ${new Date(factura.fecha).toLocaleDateString('es-CO')}\n` +
      `Método de pago: ${factura.metodo_pago || 'No especificado'}\n\n` +
      `Por favor realizar el pago a la brevedad.`;
    
    alert(mensaje);
  };

  if (!facturacionRiesgo || facturacionRiesgo.length === 0) {
    return (
      <section className="facturacion-container card">
        <div className="sin-datos">
          <div className="sin-datos-icon">
            <FontAwesomeIcon icon={faCheckCircle} size="3x" />
          </div>
          <p>No hay facturas en riesgo</p>
        </div>
      </section>
    );
  }

  return (
    <section className="facturacion-container card">
      <div className="facturacion-header">
        <div className="facturacion-title">
          <h2>
            <FontAwesomeIcon icon={faCreditCard} className="section-icon" />
            Facturación en Riesgo
          </h2>
          <span className="badge-total">
            <FontAwesomeIcon icon={faBuilding} /> {totalFacturas} facturas
          </span>
        </div>
        
        <div className="facturacion-filtros">
          <div className="buscador-wrapper">
            <FontAwesomeIcon icon={faSearch} className="search-icon" />
            <input
              type="text"
              placeholder="Buscar por empresa, monto o método..."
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
            <option value="PENDIENTE">Pendiente</option>
            <option value="FALLIDA">Fallida</option>
            <option value="PAGADA">Pagada</option>
          </select>
        </div>
      </div>

      {facturasFiltradas.length === 0 ? (
        <div className="sin-resultados">
          <div className="sin-resultados-icon">
            <FontAwesomeIcon icon={faSearch} size="3x" />
          </div>
          <p>No se encontraron facturas con los filtros aplicados</p>
        </div>
      ) : (
        <>
          <div className="tabla-responsive">
            <table className="facturacion-tabla">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>Monto</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th>Método de Pago</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {facturasPaginadas.map((factura) => {
                  const esPendiente = factura.estado === 'PENDIENTE';
                  const esFallida = factura.estado === 'FALLIDA';
                  const esPagada = factura.estado === 'PAGADA';
                  
                  return (
                    <tr key={factura.id_factura} className={
                      esFallida ? 'fallida' : esPagada ? 'pagada' : ''
                    }>
                      <td>
                        <div className="empresa-info">
                          <span className="empresa-nombre">
                            <FontAwesomeIcon icon={faBuilding} className="empresa-icon" />
                            {factura.nombre_empresa}
                          </span>
                          {factura.id_factura && (
                            <span className="factura-id">Factura #{factura.id_factura}</span>
                          )}
                        </div>
                      </td>
                      
                      <td>
                        {editandoId === factura.id_factura ? (
                          <input
                            type="number"
                            value={editForm.monto}
                            onChange={(e) => setEditForm({...editForm, monto: e.target.value})}
                            className="form-input"
                          />
                        ) : (
                          <span className="monto">
                            <FontAwesomeIcon icon={faDollarSign} className="monto-icon" />
                            {formatoCOP(factura.monto)}
                          </span>
                        )}
                      </td>
                      
                      <td>
                        {editandoId === factura.id_factura ? (
                          <select
                            value={editForm.estado}
                            onChange={(e) => setEditForm({...editForm, estado: e.target.value})}
                            className="form-select"
                          >
                            <option value="PENDIENTE">PENDIENTE</option>
                            <option value="FALLIDA">FALLIDA</option>
                            <option value="PAGADA">PAGADA</option>
                          </select>
                        ) : (
                          <span className={`badge-estado ${
                            esPagada ? 'pagada' : esFallida ? 'fallida' : 'pendiente'
                          }`}>
                            <FontAwesomeIcon icon={esPagada ? faCheck : esFallida ? faTimes : faClock} />
                            {esPagada ? ' PAGADA' : esFallida ? ' FALLIDA' : ' PENDIENTE'}
                          </span>
                        )}
                      </td>
                      
                      <td>
                        {editandoId === factura.id_factura ? (
                          <input
                            type="date"
                            value={editForm.fecha}
                            onChange={(e) => setEditForm({...editForm, fecha: e.target.value})}
                            className="form-input"
                          />
                        ) : (
                          <span className="fecha">
                            <FontAwesomeIcon icon={faCalendar} className="fecha-icon" />
                            {new Date(factura.fecha).toLocaleDateString('es-CO')}
                          </span>
                        )}
                      </td>
                      
                      <td>
                        <span className="metodo-pago">{factura.metodo_pago || '—'}</span>
                      </td>
                      
                      <td>
                        {editandoId === factura.id_factura ? (
                          <div className="action-buttons">
                            <button
                              type="button"
                              className="btn-guardar"
                              onClick={() => guardarEdicion(factura.id_factura)}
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
                              onClick={() => iniciarEdicion(factura)}
                              title="Editar factura"
                            >
                              <FontAwesomeIcon icon={faEdit} />
                              Editar
                            </button>
                            {!esPagada && (
                              <button
                                type="button"
                                className="btn-pagar"
                                onClick={() => marcarComoPagada(factura.id_factura)}
                                title="Marcar como pagada"
                              >
                                <FontAwesomeIcon icon={faCheck} />
                                Pagar
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-recordatorio"
                              onClick={() => enviarRecordatorio(factura)}
                              title="Enviar recordatorio"
                            >
                              <FontAwesomeIcon icon={faEnvelope} />
                              Recordatorio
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
                Mostrando {startIndex + 1} - {Math.min(endIndex, totalFacturas)} de {totalFacturas} facturas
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
      <div className="facturacion-resumen">
        <div className="resumen-item">
          <span className="resumen-label">Total Facturas:</span>
          <span className="resumen-valor">{totalFacturas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Pendientes:</span>
          <span className="resumen-valor pendiente">
            <FontAwesomeIcon icon={faClock} /> {pendientes}
          </span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Fallidas:</span>
          <span className="resumen-valor fallida">
            <FontAwesomeIcon icon={faExclamationTriangle} /> {fallidas}
          </span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Pagadas:</span>
          <span className="resumen-valor pagada">
            <FontAwesomeIcon icon={faCheckCircle} /> {pagadas}
          </span>
        </div>
        <div className="resumen-item destacado">
          <span className="resumen-label">Monto Total:</span>
          <span className="resumen-valor">
            <FontAwesomeIcon icon={faDollarSign} /> {formatoCOP(montoTotal)}
          </span>
        </div>
      </div>
    </section>
  );
};

export default FacturacionTable;