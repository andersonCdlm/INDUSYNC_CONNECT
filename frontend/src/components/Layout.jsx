/* ============================================================
  Layout.jsx — Componente principal de la aplicación con Sidebar y Header
  (INDUSYNC CONNECT)
  ============================================================ */
import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import ConfirmModal from './ConfirmModal'; 
import './Layout.css';

const Layout = () => {
  const navigate = useNavigate();
  const location = useLocation(); 
  
  const [user, setUser] = useState({});
  const [sincronizando, setSincronizando] = useState(true);
  const [showLogoutModal, setShowLogoutModal] = useState(false); 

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

  // Esta función SOLO abre el modal (ya NO tiene window.confirm)
  const abrirModalLogout = () => {
    setShowLogoutModal(true);
  };

  // Esta función ejecuta el cierre de sesión real
  const ejecutarLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  return (
    <>
      <div className={`layout-container ${esSuperAdmin ? 'super-admin-mode' : ''}`}>
        {!esSuperAdmin && <Sidebar />}
        
        <div className={`main-content-wrapper ${esSuperAdmin ? 'full-width' : ''}`}>
          <Header 
            user={user} 
            onLogout={abrirModalLogout} 
            sincronizando={sincronizando} 
          />
          <main className="content-area">
            <Outlet />
          </main>
        </div>
      </div>

      {/* El Modal personalizado se renderiza aquí */}
      <ConfirmModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={ejecutarLogout}
        title="¿Cerrar sesión?"
        message="Se cerrará tu sesión actual. Deberás iniciar sesión nuevamente para acceder al sistema."
        confirmText="Sí, cerrar sesión"
        cancelText="Cancelar"
        type="warning"
      />
    </>
  );
};

export default Layout;