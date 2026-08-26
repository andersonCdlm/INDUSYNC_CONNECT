/* ============================================================
  SuperAdminDashboard.jsx — Panel del administrador de la plataforma
  Solo visible para ADMIN_INDUSYNC (el dueño del SaaS, no un cliente).

  Todo lo que ve esta pantalla viene de un solo endpoint real:
  GET /api/admin/overview → empresas, MRR, facturación en riesgo,
  flota global, máquinas mudas (anti-sabotaje), alertas críticas
  y usuarios por empresa. Sin datos de adorno.

  AJUSTE: se agregó AdminNavBar (menú horizontal) para navegar
  entre secciones sin scroll interminable. Cada pestaña corresponde
  a una sección real que ya existía — no se inventó ninguna nueva.
   ============================================================ */
import React, { useState, useEffect } from 'react';
import './Dashboard.css';
import './SuperadminDashboard.css';
import AdminNavBar from '../components/Adminnavbar.jsx';

const API_MANAGE = 'http://localhost:3000';
const API_ANALYTICS = 'http://localhost:8000';

const timeAgo = (fechaISO) => {
  if (!fechaISO) return '—';
  const s = Math.floor((Date.now() - new Date(fechaISO).getTime()) / 1000);
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
};

const formatoCOP = (valor) =>
  valor != null ? `$${Number(valor).toLocaleString('es-CO')}` : '—';

const SuperAdminDashboard = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('resumen');

  useEffect(() => {
    const token = localStorage.getItem('token');
    fetch(`${API_MANAGE}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((r) => setData(r.data))
      .catch((err) => {
        console.error('Error cargando panel de admin:', err);
        setError(
          err === 403
            ? 'Este panel es solo para el administrador de la plataforma.'
            : 'No se pudo cargar el panel. Intenta de nuevo.'
        );
      });
  }, []);

  if (error) return <div className="cargando">{error}</div>;
  if (!data) return <div className="cargando">Cargando panel…</div>;

  const { empresas, mrr, facturacionRiesgo, flota, maquinasMudas, alertasCriticas, usuarios } = data;

  // Agrupa usuarios por empresa para renderizar tabla anidada
  const usuariosPorEmpresa = usuarios.reduce((acc, u) => {
    (acc[u.empresa] ||= []).push(u);
    return acc;
  }, {});

  return (
    <div className="dash">
      <main className="content sa-contenido">
        <div className="sa-header">
          <h2>Panel del Administrador</h2>
          <span className="pill activo">SOLUCIONES INDUSYNC S.A.S.</span>
        </div>

        {/* Menú horizontal: cada botón lleva a una sección real del panel.
            Los badges muestran cuántos ítems requieren atención en cada una. */}
        <AdminNavBar
          activeTab={tab}
          onTabChange={setTab}
          badges={{
            facturacion: facturacionRiesgo.length,
            flota: maquinasMudas.length,
            alertas: alertasCriticas.length,
          }}
        />

        {/* ===== RESUMEN — los 4 KPIs globales ===== */}
        {tab === 'resumen' && (
          <section className="kpis hv-seccion">
            <div className="kpi-card"><div className="kpi-icon verde">🏢</div><div>
              <p>Clientes Activos</p>
              <h3>{mrr.clientes_activos ?? 0}</h3>
              <small>empresas con suscripción activa</small></div></div>

            <div className="kpi-card"><div className="kpi-icon morado">💰</div><div>
              <p>MRR</p>
              <h3>{formatoCOP(mrr.mrr)}</h3>
              <small>ingreso mensual recurrente</small></div></div>

            <div className="kpi-card"><div className="kpi-icon azul">📊</div><div>
              <p>ARPU</p>
              <h3>{formatoCOP(mrr.arpu)}</h3>
              <small>ingreso promedio por cliente</small></div></div>

            <div className="kpi-card"><div className="kpi-icon naranja">🚛</div><div>
              <p>Flota Global</p>
              <h3>{flota.total ?? 0}</h3>
              <small>{flota.activos ?? 0} activas · {flota.en_mantenimiento ?? 0} en mantenimiento</small></div></div>
          </section>
        )}

        {/* ===== SUSCRIPCIONES — empresas + su plan y estado ===== */}
        {tab === 'suscripciones' && (
          <div className="card tabla-card hv-seccion">
            <div className="card-head"><h4>Empresas y Suscripciones</h4></div>
            <table className="tabla">
              <thead>
                <tr><th>Empresa</th><th>Plan</th><th>Estado</th><th>Renovación</th><th>Mensualidad</th></tr>
              </thead>
              <tbody>
                {empresas.map((e) => (
                  <tr key={e.id_empresa}>
                    <td>{e.nombre_empresa}</td>
                    <td>{e.plan || '—'}</td>
                    <td>
                      <span className={`pill ${e.estado_suscripcion === 'ACTIVA' ? 'activo' : 'inactivo'}`}>
                        {e.estado_suscripcion || 'SIN PLAN'}
                      </span>
                    </td>
                    <td>{e.fecha_renovacion ? new Date(e.fecha_renovacion).toLocaleDateString() : '—'}</td>
                    <td>{formatoCOP(e.precio_mensual)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ===== FACTURACIÓN EN RIESGO ===== */}
        {tab === 'facturacion' && (
          <div className="card tabla-card hv-seccion">
            <div className="card-head"><h4>Facturación en Riesgo</h4></div>
            <table className="tabla">
              <thead><tr><th>Empresa</th><th>Monto</th><th>Estado</th><th>Fecha</th></tr></thead>
              <tbody>
                {facturacionRiesgo.map((f) => (
                  <tr key={f.id_factura}>
                    <td>{f.nombre_empresa}</td>
                    <td>{formatoCOP(f.monto)}</td>
                    <td><span className="pill naranja">{f.estado}</span></td>
                    <td>{new Date(f.fecha).toLocaleDateString()}</td>
                  </tr>
                ))}
                {!facturacionRiesgo.length && (
                  <tr><td colSpan="4">Sin facturas pendientes o fallidas</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ===== FLOTA — máquinas mudas (anti-sabotaje) ===== */}
        {tab === 'flota' && (
          <div className="card tabla-card hv-seccion">
            <div className="card-head">
              <h4>Máquinas Silenciosas</h4>
              <span className="chip">+30 min sin reportar</span>
            </div>
            <table className="tabla">
              <thead><tr><th>Equipo</th><th>Ubicación</th><th>Última conexión</th></tr></thead>
              <tbody>
                {maquinasMudas.map((m) => (
                  <tr key={m.id_dispositivo}>
                    <td>{m.nombre_maquina}</td>
                    <td>{m.ubicacion_obra}</td>
                    <td>{timeAgo(m.ultima_conexion)}</td>
                  </tr>
                ))}
                {!maquinasMudas.length && (
                  <tr><td colSpan="3">Toda la flota está reportando con normalidad</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ===== ALERTAS CRÍTICAS GLOBALES ===== */}
        {tab === 'alertas' && (
          <div className="card tabla-card hv-seccion">
            <div className="card-head"><h4>Alertas Críticas (todas las empresas)</h4></div>
            <table className="tabla">
              <thead><tr><th>Equipo</th><th>Tipo</th><th>Severidad</th><th>Cuándo</th></tr></thead>
              <tbody>
                {alertasCriticas.map((a) => (
                  <tr key={a.id_alerta}>
                    <td>{a.nombre_maquina}</td>
                    <td>{a.tipo_alerta}</td>
                    <td><span className={`pill ${a.severidad === 'CRITICA' ? 'inactivo' : 'naranja'}`}>{a.severidad}</span></td>
                    <td>{timeAgo(a.timestamp_alerta)}</td>
                  </tr>
                ))}
                {!alertasCriticas.length && (
                  <tr><td colSpan="4">Sin alertas de severidad alta o crítica</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ===== USUARIOS POR EMPRESA ===== */}
        {tab === 'usuarios' && (
          <section className="card tabla-card hv-seccion">
            <div className="card-head"><h4>Usuarios por Empresa</h4></div>
            {Object.entries(usuariosPorEmpresa).map(([empresa, filas]) => (
              <div key={empresa} className="sa-bloque-empresa">
                <h5>{empresa}</h5>
                <table className="tabla sa-tabla-compacta">
                  <thead><tr><th>Rol</th><th>Usuarios</th></tr></thead>
                  <tbody>
                    {filas.map((f, i) => (
                      <tr key={i}><td>{f.nombre_rol}</td><td>{f.total}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
};

export default SuperAdminDashboard;