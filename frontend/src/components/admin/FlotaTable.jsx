import React, { useState, useMemo } from 'react';
import { formatFechaHora } from '../../utils/formatters';
import './FlotaTable.css';

const FlotaTable = ({ maquinasMudas, onRefresh }) => {
  const [busqueda, setBusqueda] = useState('');
  const [filtroUbicacion, setFiltroUbicacion] = useState('TODAS');
  const [maquinaEditando, setMaquinaEditando] = useState(null);
  const [editForm, setEditForm] = useState({});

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

  // Filtrar máquinas
  const maquinasFiltradas = useMemo(() => {
    if (!maquinasMudas) return [];
    
    return maquinasMudas.filter(maquina => {
      const coincideBusqueda = 
        maquina.nombre_maquina?.toLowerCase().includes(busqueda.toLowerCase()) ||
        maquina.ubicacion_obra?.toLowerCase().includes(busqueda.toLowerCase()) ||
        maquina.id_dispositivo?.toLowerCase().includes(busqueda.toLowerCase()) ||
        (maquina.nombre_empresa?.toLowerCase().includes(busqueda.toLowerCase()));
      
      const coincideUbicacion = 
        filtroUbicacion === 'TODAS' || 
        maquina.ubicacion_obra === filtroUbicacion;
      
      return coincideBusqueda && coincideUbicacion;
    });
  }, [maquinasMudas, busqueda, filtroUbicacion]);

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
          <h2>Máquinas Silenciosas</h2>
          <span className="badge-warning">+30 min sin reportar</span>
        </div>
        
        <div className="flota-filtros">
          <input
            type="text"
            placeholder=" Buscar por equipo, ubicación, empresa o ID..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="buscador-input"
          />
        </div>
      </div>

      {maquinasFiltradas.length === 0 ? (
        <div className="sin-resultados">
          <p>Toda la flota está reportando con normalidad</p>
        </div>
      ) : (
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
              {maquinasFiltradas.map((m) => {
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
                    
                    {/* NUEVA COLUMNA: EMPRESA */}
                    <td>
                      <div className="empresa-info">
                        <span className="empresa-nombre">{m.nombre_empresa || 'Sin asignar'}</span>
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
                        m.ubicacion_obra
                      )}
                    </td>
                    
                    <td>{formatFechaHora(m.ultima_conexion)}</td>
                    
                    <td>
                      <span className={`tiempo ${esCritico ? 'critico' : 'advertencia'}`}>
                        {tiempo}
                      </span>
                    </td>
                    
                    <td>
                      {maquinaEditando === m.id_dispositivo ? (
                        <div className="action-buttons">
                          <button className="btn-guardar" onClick={() => handleSave(m.id_dispositivo)}>
                            💾 Guardar
                          </button>
                          <button className="btn-cancelar" onClick={handleCancel}>
                            ❌ Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="action-buttons">
                          <button className="btn-editar" onClick={() => handleEdit(m)} title="Editar">
                            ✏️
                          </button>
                          <button className="btn-eliminar" onClick={() => handleDelete(m)} title="Eliminar">
                            🗑️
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
      )}

      {/* Resumen estadístico */}
      <div className="flota-resumen">
        <div className="resumen-item">
          <span className="resumen-label">Total:</span>
          <span className="resumen-valor">{totalSilenciosas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Críticas (&gt;24h):</span>
          <span className="resumen-valor critico">{criticas}</span>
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