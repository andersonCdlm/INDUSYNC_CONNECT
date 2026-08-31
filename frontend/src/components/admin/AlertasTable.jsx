import React, { useState, useMemo } from 'react';
import { timeAgo, formatoCOP } from '../../utils/formatters';
import './AlertasTable.css';

const AlertasTable = ({ alertasCriticas, onRefresh }) => {
  const [busqueda, setBusqueda] = useState('');
  const [filtroSeveridad, setFiltroSeveridad] = useState('TODAS');
  const [filtroEmpresa, setFiltroEmpresa] = useState('TODAS');
  const [alertaSeleccionada, setAlertaSeleccionada] = useState(null);

  console.log('🚨 Alertas recibidas:', alertasCriticas);

  // Obtener empresas únicas
  const empresasUnicas = useMemo(() => {
    if (!alertasCriticas) return [];
    const empresas = [...new Set(alertasCriticas.map(a => a.nombre_empresa || 'Sin asignar'))];
    return ['TODAS', ...empresas];
  }, [alertasCriticas]);

  // Filtrar alertas
  const alertasFiltradas = useMemo(() => {
    if (!alertasCriticas || !Array.isArray(alertasCriticas)) return [];

    return alertasCriticas.filter(alerta => {
      const coincideBusqueda = 
        alerta.nombre_maquina?.toLowerCase().includes(busqueda.toLowerCase()) ||
        alerta.tipo_alerta?.toLowerCase().includes(busqueda.toLowerCase()) ||
        alerta.descripcion?.toLowerCase().includes(busqueda.toLowerCase());
      
      const coincideSeveridad = 
        filtroSeveridad === 'TODAS' || 
        alerta.severidad === filtroSeveridad;
      
      const coincideEmpresa = 
        filtroEmpresa === 'TODAS' || 
        (alerta.nombre_empresa || 'Sin asignar') === filtroEmpresa;
      
      return coincideBusqueda && coincideSeveridad && coincideEmpresa;
    });
  }, [alertasCriticas, busqueda, filtroSeveridad, filtroEmpresa]);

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

  // Obtener ícono de severidad
  const getSeveridadIcon = (severidad) => {
    switch(severidad) {
      case 'CRITICA': return '🔴';
      case 'ALTA': return '🟠';
      case 'MEDIA': return '🟡';
      default: return '🟢';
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
      alert(' No se pudo actualizar la alerta');
    }
  };

  // Ver detalles de la alerta
  const verDetalles = (alerta) => {
    const mensaje = `🚨 DETALLES DE ALERTA\n\n` +
      `Equipo: ${alerta.nombre_maquina}\n` +
      `ID Dispositivo: ${alerta.id_dispositivo}\n` +
      `Empresa: ${alerta.nombre_empresa || 'Sin asignar'}\n` +
      `Tipo: ${alerta.tipo_alerta}\n` +
      `Severidad: ${alerta.severidad}\n` +
      `Descripción: ${alerta.descripcion || 'Sin descripción'}\n` +
      `Valor: ${alerta.valor}\n` +
      `Umbral: ${alerta.umbral}\n` +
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
    // window.location.href = `/ots/nueva?alerta=${alerta.id_alerta}`;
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
          <h2>Alertas Críticas</h2>
          <span className="badge-total">{totalAlertas} alertas</span>
        </div>
        
        <div className="alertas-filtros">
          <input
            type="text"
            placeholder="🔍 Buscar por equipo, tipo o descripción..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="buscador-input"
          />
          
          <select
            value={filtroSeveridad}
            onChange={(e) => setFiltroSeveridad(e.target.value)}
            className="filtro-select"
          >
            <option value="TODAS">Todas las severidades</option>
            <option value="CRITICA">🔴 Crítica</option>
            <option value="ALTA">🟠 Alta</option>
            <option value="MEDIA">🟡 Media</option>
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
          <div className="sin-alertas-icon">✓</div>
          <p>No hay alertas que coincidan con los filtros</p>
          <small>Todas las máquinas están operando normalmente</small>
        </div>
      ) : (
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
              {alertasFiltradas.map((alerta) => {
                const severidadClass = getSeveridadClass(alerta.severidad);
                const esCritica = alerta.severidad === 'CRITICA';
                
                return (
                  <tr key={alerta.id_alerta} className={esCritica ? 'critica' : ''}>
                    <td>
                      <div className="equipo-info">
                        <span className="equipo-nombre">{alerta.nombre_maquina}</span>
                        <span className="equipo-id">{alerta.id_dispositivo}</span>
                      </div>
                    </td>
                    
                    <td>
                      <span className="empresa-nombre">
                        {alerta.nombre_empresa || 'Sin asignar'}
                      </span>
                    </td>
                    
                    <td>
                      <div className="tipo-alerta">
                        <span className="tipo-icon">{alerta.tipo_alerta === 'TEMPERATURA' ? '🌡️' : 
                          alerta.tipo_alerta === 'PRESION' ? '📊' :
                          alerta.tipo_alerta === 'VIBRACION' ? '📳' :
                          alerta.tipo_alerta === 'CORRIENTE' ? '' : '⚠️'}</span>
                        <span>{alerta.tipo_alerta}</span>
                      </div>
                    </td>
                    
                    <td>
                      <span className={`badge-severidad ${severidadClass}`}>
                        {getSeveridadIcon(alerta.severidad)} {alerta.severidad}
                      </span>
                    </td>
                    
                    <td>
                      <div className="valores">
                        <span className="valor-actual">
                          {alerta.valor} {alerta.unidad || ''}
                        </span>
                        <span className="valor-umbral">
                          Umbral: {alerta.umbral} {alerta.unidad || ''}
                        </span>
                      </div>
                    </td>
                    
                    <td>
                      <div className="tiempo-alerta">
                        <span className="fecha-relativa">{timeAgo(alerta.timestamp_alerta)}</span>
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
                          👁️ Ver
                        </button>
                        <button
                          type="button"
                          className="btn-ot"
                          onClick={() => crearOT(alerta)}
                          title="Crear orden de trabajo"
                        >
                          🔧 OT
                        </button>
                        <button
                          type="button"
                          className="btn-atender"
                          onClick={() => marcarComoAtendida(alerta.id_alerta)}
                          title="Marcar como atendida"
                        >
                          ✓ Atender
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Resumen estadístico */}
      <div className="alertas-resumen">
        <div className="resumen-item">
          <span className="resumen-label">Total Alertas:</span>
          <span className="resumen-valor">{totalAlertas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label"> Críticas:</span>
          <span className="resumen-valor critica">{criticas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">🟠 Altas:</span>
          <span className="resumen-valor alta">{altas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">🟡 Medias:</span>
          <span className="resumen-valor media">{medias}</span>
        </div>
      </div>
    </section>
  );
};

export default AlertasTable;