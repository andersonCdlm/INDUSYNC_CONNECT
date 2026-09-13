/* ============================================================
  Header.jsx — Componente de cabecera con información del usuario
  (INDUSYNC CONNECT)
  ============================================================ */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUser, faCog, faSignOutAlt, faCheckCircle, faBuilding } from '@fortawesome/free-solid-svg-icons';
import './Header.css';

const Header = ({ user = {}, onLogout, sincronizando = true }) => {
  const navigate = useNavigate();

  // Extraer datos de forma segura
  const nombre = user.nombre || user.first_name || '';
  const apellido = user.apellido || user.last_name || '';
  const empresa = user.empresa || user.company || user.empresa_nombre || 'Sin empresa asignada';

  const getNombreCompleto = () => {
    const partes = [];
    if (nombre) partes.push(nombre);
    if (apellido) partes.push(apellido);
    if (partes.length > 0) return partes.join(' ');
    if (user.email) return user.email.split('@')[0];
    return 'Usuario';
  };

  // Ahora solo llama a la prop onLogout (que abre el modal desde Layout)
  const handleLogout = () => {
    if (onLogout) {
      onLogout(); 
    }
  };

  return (
    <header className="app-header">
      
      {/* LADO IZQUIERDO: Logo + Badge de sincronización JUNTOS */}
      <div className="header-left">
        <img src="/imagen/logo.png" alt="Logo INDUSYNC" className="header-logo" />
        <span className={`badge-sync ${sincronizando ? 'activo' : 'inactivo'}`}>
          <FontAwesomeIcon icon={faCheckCircle} />
          {sincronizando ? 'Sincronización activa' : 'Sin conexión'}
        </span>
      </div>

      {/* LADO DERECHO: Usuario + Logout */}
      <div className="header-right">
        <div className="user-info">
          <div className="user-avatar">
            <FontAwesomeIcon icon={faUser} className="user-icon" />
          </div>
          
          <div className="user-details">
            <span className="user-name">{getNombreCompleto()}</span>
            <span className="user-company">
              <FontAwesomeIcon icon={faBuilding} className="company-icon" />
              {empresa}
            </span>
          </div>
          
          <FontAwesomeIcon icon={faCog} className="gear-icon" title="Configuración" />
        </div>

        <button className="btn-logout" onClick={handleLogout}>
          <FontAwesomeIcon icon={faSignOutAlt} />
          <span>Cerrar Sesión</span>
        </button>
      </div>
      
    </header>
  );
};

export default Header;