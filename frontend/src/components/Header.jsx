/* ============================================================
  Header.jsx — Barra superior del panel (INDUSYNC CONNECT)
  Autor: Luis Anderson Tique Pinto

  Componente independiente del Dashboard: se puede reutilizar en
  cualquier página interna (Dispositivos, Analytics, Alertas,
  Configuración) sin duplicar el JSX del header en cada una.
  ============================================================ */

import React from 'react';
import './Header.css';

/**
 * @param {object} props
 * @param {object} props.user - usuario autenticado (de useAuth)
 * @param {function} props.onLogout - función a ejecutar al cerrar sesión
 * @param {boolean} [props.sincronizando=true] - estado del badge de sincronización
 */
const Header = ({ user, onLogout, sincronizando = true }) => {
  return (
    <header className="app-header">
      <div className="header-left">
        <span className={`badge-sync ${sincronizando ? '' : 'apagado'}`}>
          ● {sincronizando ? 'Sincronización activa' : 'Sin conexión'}
        </span>
      </div>
      <div className="header-right">
        <span className="user-name">{user?.full_name || user?.nombre_usuario || 'Usuario'}</span>
        <button className="btn-logout" onClick={onLogout}>Cerrar Sesión</button>
      </div>
    </header>
  );
};

export default Header;