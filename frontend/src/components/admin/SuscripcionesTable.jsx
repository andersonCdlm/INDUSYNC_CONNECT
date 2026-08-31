import React, { useState, useMemo } from 'react';
import { formatoCOP } from '../../utils/formatters';
import { updateEmpresa } from '../../services/adminApi';
import './SuscripcionesTable.css';

const SuscripcionesTable = ({ empresas, onCambio }) => {
  const [editandoId, setEditandoId] = useState(null);
  const [editForm, setEditForm] = useState({ plan: '', precio_mensual: '', estado_suscripcion: '' });
  const [guardando, setGuardando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');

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
          <h2>Empresas y Suscripciones</h2>
          <span className="badge-total">{totalEmpresas} empresas</span>
        </div>
        
        <div className="suscripciones-filtros">
          <input
            type="text"
            placeholder="🔍 Buscar por empresa o plan..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="buscador-input"
          />
          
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
          <div className="sin-resultados-icon"></div>
          <p>No se encontraron empresas con los filtros aplicados</p>
        </div>
      ) : (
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
              {empresasFiltradas.map((e) => {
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
                          {esActiva ? '✓ ACTIVA' : ' CERRADA'}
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
                            💾 Guardar
                          </button>
                          <button
                            type="button"
                            className="btn-cancelar"
                            onClick={cancelarEdicion}
                            disabled={guardando}
                          >
                            ❌ Cancelar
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
                            ✏️ Editar
                          </button>
                          <button
                            type="button"
                            className={esActiva ? 'btn-desactivar' : 'btn-activar'}
                            onClick={() => alternarEstado(e)}
                            title={esActiva ? 'Desactivar' : 'Activar'}
                          >
                            {esActiva ? '🔒 Desactivar' : ' Activar'}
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