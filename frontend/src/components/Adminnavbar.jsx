/* ============================================================
  AdminNavBar.jsx — Menú horizontal del Panel de Super-Admin
  (INDUSYNC CONNECT)
  Autor: Luis Anderson Tique Pinto
  ============================================================ */

import React from 'react';
import './AdminNavBar.css';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faChartLine, 
  faCreditCard, 
  faFileInvoiceDollar, 
  faTruck, 
  faBell, 
  faUsers 
} from '@fortawesome/free-solid-svg-icons';

const TABS = [
  { id: 'resumen',       label: 'Resumen',       icon: faChartLine },
  { id: 'suscripciones', label: 'Suscripciones', icon: faCreditCard },
  { id: 'facturacion',   label: 'Facturación',   icon: faFileInvoiceDollar },
  { id: 'flota',         label: 'Flota',         icon: faTruck },
  { id: 'alertas',       label: 'Alertas',       icon: faBell },
  { id: 'usuarios',      label: 'Usuarios',      icon: faUsers },
];

const AdminNavBar = ({ activeTab, onTabChange, badges = {} }) => {
  return (
    <nav className="admin-navbar">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={`admin-nav-btn ${activeTab === t.id ? 'activo' : ''}`}
          onClick={() => onTabChange?.(t.id)}
        >
          <FontAwesomeIcon icon={t.icon} className="admin-nav-icon" />
          <span>{t.label}</span>
          {badges[t.id] > 0 && (
            <span className="admin-nav-badge">{badges[t.id]}</span>
          )}
        </button>
      ))}
    </nav>
  );
};

export default AdminNavBar;
export { TABS };