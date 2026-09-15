/* ============================================================
  AlertasTable.jsx — Gestión de Alertas Críticas
  INDUSYNC CONNECT
  ============================================================ */

import React, { useState, useMemo, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faSearch, faExclamationTriangle, faCheckCircle,
  faEye, faWrench, faCheck, faClock,
  faThermometerHalf, faGaugeHigh, faWaveSquare,
  faBolt, faBell, faBuilding, faChevronLeft,
  faChevronRight, faAngleDoubleLeft, faAngleDoubleRight
} from '@fortawesome/free-solid-svg-icons';
import { timeAgo, formatoCOP } from '../../utils/formatters';
import './AlertasTable.css';

const AlertasTable = ({ alertasCriticas, onRefresh }) => {
  const [busqueda, setBusqueda] = useState('');
  const [filtroSeveridad, setFiltroSeveridad] = useState('TODAS');
  const [filtroEmpresa, setFiltroEmpresa] = useState('TODAS');
  
  // Estados para paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // ✅ DEBUG: Ver la estructura real de los datos
  useEffect(() => {
    if (alertasCriticas && alertasCriticas.length > 0) {
      console.log('📊 Estructura completa de la primera alerta:', alertasCriticas[0]);
      console.log('🔑 Keys disponibles:', Object.keys(alertasCriticas[0]));
    }
  }, [alertasCriticas]);

  // ✅ CAPA DE NORMALIZACIÓN ROBUSTA
  const alertasNormalizadas = useMemo(() => {
    if (!alertasCriticas || !Array.isArray(alertasCriticas)) return [];
    
    return alertasCriticas.map(a => {
      // ✅ Buscar en TODOS los posibles nombres de campo
      const rawDeviceId = a.id_dispositivo || 
                          a.dispositivo_id || 
                          a.device_id || 
                          a.deviceId || 
                          a.id_equipo || 
                          a.equipo_id || 
                          a.maquina_id || 
                          a.sensor_id || 
                          a.id_sensor ||
                          a.id;
      
      return {
        id_alerta: a.id_alerta || a.id,
        // ✅ Solo usar el ID si existe y no es un objeto
        id_dispositivo: (rawDeviceId !== undefined && rawDeviceId !== null && rawDeviceId !== '') 
                        ? String(rawDeviceId) 
                        : 'N/A',
        // ✅ El nombre puede venir de otros campos
        nombre_maquina: a.nombre_maquina || 
                        a.nombre || 
                        a.maquina || 
                        a.dispositivo || 
                        a.equipo || 
                        'Sin nombre',
        tipo_alerta: a.tipo || a.tipo_alerta || 'GENERAL',
        descripcion: a.descripcion || 'Sin descripción',
        severidad: (a.severidad || 'BAJA').toUpperCase(),
        resuelto: a.resuelto || false,
        timestamp_alerta: a.fecha || a.timestamp_alerta || a.createdAt || a.created_at || new Date().toISOString(),
        nombre_empresa: a.nombre_empresa || a.empresa || a.cliente || 'Sin asignar',
        id_empresa: a.id_empresa || a.empresaId || a.cliente_id,
        valor: a.valor !== undefined ? a.valor : 'N/A',
        umbral: a.umbral !== undefined ? a.umbral : 'N/A',
        unidad: a.unidad || ''
      };
    });
  }, [alertasCriticas]);

  // Obtener empresas únicas para el filtro
  const empresasUnicas = useMemo(() => {
    if (!alertasNormalizadas) return [];
    const empresas = [...new Set(alertasNormalizadas.map(a => a.nombre_empresa).filter(Boolean))];
    return ['TODAS', ...empresas];
  }, [alertasNormalizadas]);

  // Filtrar alertas
  const alertasFiltradas = useMemo(() => {
    if (!alertasNormalizadas || !Array.isArray(alertasNormalizadas)) return [];

    return alertasNormalizadas.filter(alerta => {
      const coincideBusqueda = 
        (alerta.nombre_maquina || '').toLowerCase().includes(busqueda.toLowerCase()) ||
        (alerta.id_dispositivo || '').toLowerCase().includes(busqueda.toLowerCase()) ||
        (alerta.tipo_alerta || '').toLowerCase().includes(busqueda.toLowerCase()) ||
        (alerta.descripcion || '').toLowerCase().includes(busqueda.toLowerCase());
      
      const coincideSeveridad = 
        filtroSeveridad === 'TODAS' || 
        alerta.severidad === filtroSeveridad;
      
      const coincideEmpresa = 
        filtroEmpresa === 'TODAS' || 
        alerta.nombre_empresa === filtroEmpresa;
      
      return coincideBusqueda && coincideSeveridad && coincideEmpresa;
    });
  }, [alertasNormalizadas, busqueda, filtroSeveridad, filtroEmpresa]);

  // Calcular paginación
  const totalPages = Math.ceil(alertasFiltradas.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const alertasPaginadas = alertasFiltradas.slice(startIndex, endIndex);

  // Resetear a página 1 cuando cambian los filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [busqueda, filtroSeveridad, filtroEmpresa, itemsPerPage]);

  // Funciones de navegación
  const goToPage = (page) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  const goToPrevious = () => goToPage(currentPage - 1);
  const goToNext = () => goToPage(currentPage + 1);
  const goToFirst = () => goToPage(1);
  const goToLast = () => goToPage(totalPages);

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
  const totalAlertas = alertasFiltradas.length;
  const criticas = alertasFiltradas.filter(a => a.severidad === 'CRITICA').length;
  const altas = alertasFiltradas.filter(a => a.severidad === 'ALTA').length;
  const medias = alertasFiltradas.filter(a => a.severidad === 'MEDIA').length;

  // Obtener color de severidad
  const getSeveridadClass = (severidad) => {
    switch(severidad) {
      case 'CRITICA': return 'critica';
      case 'ALTA': return 'alta';
      case 'MEDIA': return 'media';
      default: return 'baja';
    }
  };

  // Iconos de severidad
  const getSeveridadIcon = (severidad) => {
    switch(severidad) {
      case 'CRITICA': return faExclamationTriangle;
      case 'ALTA': return faExclamationTriangle;
      case 'MEDIA': return faBell;
      default: return faCheckCircle;
    }
  };

  // Icono según tipo de alerta
  const getTipoAlertaIcon = (tipo) => {
    switch(tipo) {
      case 'TEMPERATURA': return faThermometerHalf;
      case 'PRESION': return faGaugeHigh;
      case 'VIBRACION': return faWaveSquare;
      case 'CORRIENTE': return faBolt;
      default: return faExclamationTriangle;
    }
  };

  // Marcar alerta como atendida
  const marcarComoAtendida = async (idAlerta) => {
    const confirmacion = window.confirm('¿Marcar esta alerta como atendida/resuelta?');
    if (!confirmacion) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:3000/api/admin/alertas/${idAlerta}/atender`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) throw new Error('Error al marcar como atendida');
      
      alert('✅ Alerta marcada como atendida');
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Error:', err);
      alert('❌ No se pudo actualizar la alerta');
    }
  };

  // Ver detalles de la alerta
  const verDetalles = (alerta) => {
    const mensaje = `🚨 DETALLES DE ALERTA\n\n` +
      `Equipo: ${alerta.nombre_maquina}\n` +
      `ID Dispositivo: ${alerta.id_dispositivo}\n` +
      `Empresa: ${alerta.nombre_empresa}\n` +
      `Tipo: ${alerta.tipo_alerta}\n` +
      `Severidad: ${alerta.severidad}\n` +
      `Descripción: ${alerta.descripcion}\n` +
      `Valor: ${alerta.valor} ${alerta.unidad}\n` +
      `Umbral: ${alerta.umbral} ${alerta.unidad}\n` +
      `Fecha: ${new Date(alerta.timestamp_alerta).toLocaleString('es-CO')}\n` +
      `Hace: ${timeAgo(alerta.timestamp_alerta)}`;
    
    alert(mensaje);
  };

  // Crear OT desde alerta
  const crearOT = (alerta) => {
    alert(`🔧 Crear Orden de Trabajo\n\n` +
      `Equipo: ${alerta.nombre_maquina}\n` +
      `Alerta: ${alerta.tipo_alerta} (${alerta.severidad})\n\n` +
      `Redirigiendo al módulo de OTs...`);
  };

  if (!alertasCriticas) {
    return (
      <section className="alertas-container card">
        <div className="loading">Cargando alertas...</div>
      </section>
    );
  }

  return (
    <section className="alertas-container card">
      <div className="alertas-header">
        <div className="alertas-title">
          <h2>
            <FontAwesomeIcon icon={faBell} className="section-icon" />
            Alertas Críticas
          </h2>
          <span className="badge-total">
            <FontAwesomeIcon icon={faBuilding} /> {totalAlertas} alertas
          </span>
        </div>
        
        <div className="alertas-filtros">
          <div className="buscador-wrapper">
            <FontAwesomeIcon icon={faSearch} className="search-icon" />
            <input
              type="text"
              placeholder="Buscar por equipo, ID, tipo o descripción..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="buscador-input"
            />
          </div>
          
          <select
            value={filtroSeveridad}
            onChange={(e) => setFiltroSeveridad(e.target.value)}
            className="filtro-select"
          >
            <option value="TODAS">Todas las severidades</option>
            <option value="CRITICA">🔴 Crítica</option>
            <option value="ALTA">🟠 Alta</option>
            <option value="MEDIA">🟡 Media</option>
            <option value="BAJA"> Baja</option>
          </select>

          <select
            value={filtroEmpresa}
            onChange={(e) => setFiltroEmpresa(e.target.value)}
            className="filtro-select"
          >
            {empresasUnicas.map((empresa, idx) => (
              <option key={idx} value={empresa}>
                {empresa === 'TODAS' ? 'Todas las empresas' : empresa}
              </option>
            ))}
          </select>
        </div>
      </div>

      {alertasFiltradas.length === 0 ? (
        <div className="sin-alertas">
          <div className="sin-alertas-icon">
            <FontAwesomeIcon icon={faCheckCircle} size="3x" />
          </div>
          <p>No hay alertas que coincidan con los filtros</p>
          <small>Todas las máquinas están operando normalmente</small>
        </div>
      ) : (
        <>
          <div className="tabla-responsive">
            <table className="alertas-tabla">
              <thead>
                <tr>
                  <th>Equipo</th>
                  <th>Empresa</th>
                  <th>Tipo</th>
                  <th>Severidad</th>
                  <th>Valor / Umbral</th>
                  <th>Cuándo</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {alertasPaginadas.map((alerta) => {
                  const severidadClass = getSeveridadClass(alerta.severidad);
                  const esCritica = alerta.severidad === 'CRITICA';
                  
                  return (
                    <tr key={alerta.id_alerta} className={esCritica ? 'critica' : ''}>
                      {/* ✅ COLUMNA EQUIPO (Muestra nombre e ID del dispositivo) */}
                      <td>
                        <div className="equipo-nombre">{alerta.nombre_maquina}</div>
                        <div className="equipo-id">{alerta.id_dispositivo}</div>
                      </td>
                      
                      <td>
                        <span className="empresa-nombre">
                          <FontAwesomeIcon icon={faBuilding} className="empresa-icon" />
                          {alerta.nombre_empresa}
                        </span>
                      </td>
                      
                      <td>
                        <div className="tipo-alerta">
                          <FontAwesomeIcon icon={getTipoAlertaIcon(alerta.tipo_alerta)} className="tipo-icon" />
                          <span>{alerta.tipo_alerta}</span>
                        </div>
                      </td>
                      
                      <td>
                        <span className={`badge-severidad ${severidadClass}`}>
                          <FontAwesomeIcon icon={getSeveridadIcon(alerta.severidad)} />
                          {' '}{alerta.severidad}
                        </span>
                      </td>
                      
                      <td>
                        <div className="valores">
                          <span className="valor-actual">
                            {alerta.valor} {alerta.unidad}
                          </span>
                          <span className="valor-umbral">
                            Umbral: {alerta.umbral} {alerta.unidad}
                          </span>
                        </div>
                      </td>
                      
                      <td>
                        <div className="tiempo-alerta">
                          <span className="fecha-relativa">
                            <FontAwesomeIcon icon={faClock} />
                            {' '}{timeAgo(alerta.timestamp_alerta)}
                          </span>
                          <span className="fecha-absoluta">
                            {new Date(alerta.timestamp_alerta).toLocaleString('es-CO')}
                          </span>
                        </div>
                      </td>
                      
                      <td>
                        <div className="action-buttons">
                          <button
                            type="button"
                            className="btn-detalles"
                            onClick={() => verDetalles(alerta)}
                            title="Ver detalles completos"
                          >
                            <FontAwesomeIcon icon={faEye} />
                            <span className="btn-text">Ver</span>
                          </button>
                          <button
                            type="button"
                            className="btn-ot"
                            onClick={() => crearOT(alerta)}
                            title="Crear orden de trabajo"
                          >
                            <FontAwesomeIcon icon={faWrench} />
                            <span className="btn-text">OT</span>
                          </button>
                          <button
                            type="button"
                            className="btn-atender"
                            onClick={() => marcarComoAtendida(alerta.id_alerta)}
                            title="Marcar como atendida"
                          >
                            <FontAwesomeIcon icon={faCheck} />
                            <span className="btn-text">Atender</span>
                          </button>
                        </div>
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
                Mostrando {startIndex + 1} - {Math.min(endIndex, totalAlertas)} de {totalAlertas} alertas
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
      <div className="alertas-resumen">
        <div className="resumen-item">
          <span className="resumen-label">Total Alertas:</span>
          <span className="resumen-valor">{totalAlertas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Críticas:</span>
          <span className="resumen-valor critica">
            <FontAwesomeIcon icon={faExclamationTriangle} /> {criticas}
          </span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Altas:</span>
          <span className="resumen-valor alta">
            <FontAwesomeIcon icon={faExclamationTriangle} /> {altas}
          </span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Medias:</span>
          <span className="resumen-valor media">
            <FontAwesomeIcon icon={faBell} /> {medias}
          </span>
        </div>
      </div>
    </section>
  );
};

export default AlertasTable;