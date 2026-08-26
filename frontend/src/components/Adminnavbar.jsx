/* ============================================================
  AdminNavBar.jsx — Menú horizontal del Panel de Super-Admin
  (INDUSYNC CONNECT)
  Autor: Luis Anderson Tique Pinto

  Barra de pestañas horizontal para navegar entre las secciones
  del panel de administrador global (ADMIN_INDUSYNC): Resumen,
  Empresas, Suscripciones, Facturación, Flota, Alertas y Usuarios.

  Uso en SuperAdmin.jsx:
    const [tab, setTab] = useState('resumen');
    <AdminNavBar activeTab={tab} onTabChange={setTab} />
    {tab === 'resumen' && <SeccionResumen ... />}
    {tab === 'empresas' && <SeccionEmpresas ... />}
    ...
  ============================================================ */

import React from 'react';
import './AdminNavBar.css';

const TABS = [
  { id: 'resumen',       label: 'Resumen',       icon: '📊' },
  { id: 'suscripciones', label: 'Suscripciones', icon: '💳' },
  { id: 'facturacion',   label: 'Facturación',   icon: '🧾' },
  { id: 'flota',         label: 'Flota',         icon: '🚚' },
  { id: 'alertas',       label: 'Alertas',       icon: '🔔' },
  { id: 'usuarios',      label: 'Usuarios',      icon: '👥' },
];

/**
 * @param {string} activeTab - id de la pestaña activa (ver TABS)
 * @param {function} onTabChange - callback(id) al hacer clic en una pestaña
 * @param {object} [badges] - opcional: { facturacion: 1, alertas: 3 } para mostrar contadores
 */
const AdminNavBar = ({ activeTab, onTabChange, badges = {} }) => {
  return (
    <nav className="admin-navbar">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={`admin-nav-btn ${activeTab === t.id ? 'activo' : ''}`}
          onClick={() => onTabChange?.(t.id)}
        >
          <span className="admin-nav-icon">{t.icon}</span>
          {t.label}
          {badges[t.id] > 0 && <span className="admin-nav-badge">{badges[t.id]}</span>}
        </button>
      ))}
    </nav>
  );
};

export default AdminNavBar;
export { TABS };