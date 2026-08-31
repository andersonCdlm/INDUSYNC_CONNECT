import React, { useState, useMemo } from 'react';
import { formatoCOP } from '../../utils/formatters';
import './FacturacionTable.css';

const FacturacionTable = ({ facturacionRiesgo, onRefresh }) => {
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [editandoId, setEditandoId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [guardando, setGuardando] = useState(false);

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
    const mensaje = `📧 RECORDATORIO DE PAGO\n\n` +
      `Empresa: ${factura.nombre_empresa}\n` +
      `Monto: ${formatoCOP(factura.monto)}\n` +
      `Fecha: ${new Date(factura.fecha).toLocaleDateString('es-CO')}\n` +
      `Método de pago: ${factura.metodo_pago || 'No especificado'}\n\n` +
      `Por favor realizar el pago a la brevedad.`;
    
    alert(mensaje);
    // Aquí podrías integrar con email/SMS:
    // await fetch('http://localhost:3000/api/admin/facturas/enviar-recordatorio', {...});
  };

  if (!facturacionRiesgo || facturacionRiesgo.length === 0) {
    return (
      <section className="facturacion-container card">
        <div className="sin-datos">
          <div className="sin-datos-icon">✓</div>
          <p>No hay facturas en riesgo</p>
        </div>
      </section>
    );
  }

  return (
    <section className="facturacion-container card">
      <div className="facturacion-header">
        <div className="facturacion-title">
          <h2>Facturación en Riesgo</h2>
          <span className="badge-total">{totalFacturas} facturas</span>
        </div>
        
        <div className="facturacion-filtros">
          <input
            type="text"
            placeholder="🔍 Buscar por empresa, monto o método..."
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
            <option value="PENDIENTE">Pendiente</option>
            <option value="FALLIDA">Fallida</option>
            <option value="PAGADA">Pagada</option>
          </select>
        </div>
      </div>

      {facturasFiltradas.length === 0 ? (
        <div className="sin-resultados">
          <div className="sin-resultados-icon"></div>
          <p>No se encontraron facturas con los filtros aplicados</p>
        </div>
      ) : (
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
              {facturasFiltradas.map((factura) => {
                const esPendiente = factura.estado === 'PENDIENTE';
                const esFallida = factura.estado === 'FALLIDA';
                const esPagada = factura.estado === 'PAGADA';
                
                return (
                  <tr key={factura.id_factura} className={
                    esFallida ? 'fallida' : esPagada ? 'pagada' : ''
                  }>
                    <td>
                      <div className="empresa-info">
                        <span className="empresa-nombre">{factura.nombre_empresa}</span>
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
                        <span className="monto">{formatoCOP(factura.monto)}</span>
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
                          {esPagada ? '✓ PAGADA' : esFallida ? '✗ FALLIDA' : ' PENDIENTE'}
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
                            onClick={() => iniciarEdicion(factura)}
                            title="Editar factura"
                          >
                            ✏️ Editar
                          </button>
                          {!esPagada && (
                            <button
                              type="button"
                              className="btn-pagar"
                              onClick={() => marcarComoPagada(factura.id_factura)}
                              title="Marcar como pagada"
                            >
                              ✓ Pagar
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-recordatorio"
                            onClick={() => enviarRecordatorio(factura)}
                            title="Enviar recordatorio"
                          >
                            📧 Recordatorio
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
      <div className="facturacion-resumen">
        <div className="resumen-item">
          <span className="resumen-label">Total Facturas:</span>
          <span className="resumen-valor">{totalFacturas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Pendientes:</span>
          <span className="resumen-valor pendiente">{pendientes}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Fallidas:</span>
          <span className="resumen-valor fallida">{fallidas}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">Pagadas:</span>
          <span className="resumen-valor pagada">{pagadas}</span>
        </div>
        <div className="resumen-item destacado">
          <span className="resumen-label">Monto Total:</span>
          <span className="resumen-valor">{formatoCOP(montoTotal)}</span>
        </div>
      </div>
    </section>
  );
};

export default FacturacionTable;