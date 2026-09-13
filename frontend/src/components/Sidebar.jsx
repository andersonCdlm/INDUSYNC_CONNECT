/* ============================================================
  Sidebar.jsx — Menú lateral del Panel 
  (INDUSYNC CONNECT)
  ============================================================ */
import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faChartLine, 
  faDesktop, 
  faChartBar, 
  faBell,
  faUserShield,
  faUsers,       
  faSliders      
} from '@fortawesome/free-solid-svg-icons';
import './Sidebar.css';

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Obtener usuario del localStorage para verificar rol
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const esSuperAdmin = user.role === 'ADMIN_INDUSYNC';
  const esAdminEmpresa = user.role === 'ADMIN_EMPRESA' || esSuperAdmin;

  const menuItems = [
    { path: '/dashboard', label: 'Dashboard', icon: faChartLine },
    { path: '/dispositivos', label: 'Dispositivos', icon: faDesktop },
    { path: '/analytics', label: 'Analytics', icon: faChartBar },
    { path: '/alertas', label: 'Alertas', icon: faBell },
    
    // Nuevas secciones visibles para ADMIN_EMPRESA y SUPER ADMIN
    ...(esAdminEmpresa ? [
      { path: '/usuarios', label: 'Usuarios', icon: faUsers },
      { path: '/umbrales', label: 'Umbrales', icon: faSliders }
    ] : []),
    
    // Solo visible para ADMIN_INDUSYNC (Super Admin)
    ...(esSuperAdmin ? [{ 
      path: '/super-admin', 
      label: 'Super Admin', 
      icon: faUserShield 
    }] : [])
  ];

  return (
    <aside className="sidebar">
      <div className="logo">
        <h1>INDUSYNC</h1>
        <span>CONNECT</span>
        <h5>Monitoreo predictivo de maquinaria industrial</h5>
      </div>
      
      <nav className="sidebar-nav">
        {menuItems.map((item) => (
          <button
            key={item.path}
            className={`nav-item ${location.pathname === item.path ? 'activo' : ''}`}
            onClick={() => navigate(item.path)}
            title={item.label}
          >
            <FontAwesomeIcon icon={item.icon} className="nav-icon" />
            <span className="nav-label">{item.label}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
};

export default Sidebar;