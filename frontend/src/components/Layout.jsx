import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import './Layout.css';

const Layout = () => {
  const navigate = useNavigate();
  const location = useLocation(); 
  
  const [user, setUser] = useState({});
  const [sincronizando, setSincronizando] = useState(true);

  // Detecta si estamos en super-admin
  const esSuperAdmin = location.pathname === '/super-admin';

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (error) {
        console.error("Error al leer el usuario del localStorage", error);
      }
    }
  }, []);

  const handleLogout = () => {
    if (window.confirm('¿Estás seguro que deseas cerrar sesión?')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      navigate('/login');
    }
  };

  return (
    <div className={`layout-container ${esSuperAdmin ? 'super-admin-mode' : ''}`}>
      {/* Solo muestra el sidebar si NO estamos en super-admin */}
      {!esSuperAdmin && <Sidebar />}
      
      <div className={`main-content-wrapper ${esSuperAdmin ? 'full-width' : ''}`}>
        <Header 
          user={user} 
          onLogout={handleLogout} 
          sincronizando={sincronizando} 
        />
        <main className="content-area">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;