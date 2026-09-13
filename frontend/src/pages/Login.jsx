/* ============================================================
  Login.jsx — Inicio de Sesión INDUSYNC CONNECT
  ============================================================ */
import React, { useState } from 'react';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faGlobe, faExclamationTriangle, faKey, 
  faEnvelope, faLock, faRightToBracket, 
  faSpinner, faLocationDot, faEye, faEyeSlash, 
  faArrowLeft, faShieldHalved
} from '@fortawesome/free-solid-svg-icons';
import './Login.css';
import '../App.css';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryLoading, setRecoveryLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await axios.post('http://localhost:3000/api/auth/login', {
        email,
        password
      });

      const { token, user } = response.data.data;
      
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));

      if (user.role === 'ADMIN_INDUSYNC') {
        window.location.href = '/super-admin';
      } else {
        window.location.href = '/dashboard';
      }

    } catch (error) {
      setError(error.response?.data?.message || 'Credenciales incorrectas. Verifica tu email y contraseña.');
      console.error('Error de login:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRecovery = async (e) => {
    e.preventDefault();
    setRecoveryLoading(true);
    try {
      await axios.post('http://localhost:3000/api/auth/recuperar-password', {
        email: recoveryEmail
      });
      alert('✅ Se ha enviado un correo con instrucciones para restablecer tu contraseña.');
      setShowRecovery(false);
      setRecoveryEmail('');
    } catch (error) {
      alert('❌ Error al enviar el correo. Verifica el email ingresado o contacta al administrador.');
    } finally {
      setRecoveryLoading(false);
    }
  };

  return (
    <div className="login-page">
      {/* ===== BARRA DE NAVEGACIÓN SUPERIOR ===== */}
      <div className="login-navbar">
        <div className="navbar-brand">
          <img src="/imagen/logo.png" alt="Logo INDUSYNC" className="navbar-logo-img" />
          <h1 className="navbar-logo">INDUSYNC</h1>
          <span className="navbar-sublogo">CONNECT</span>
        </div>
        
        <div className="navbar-actions">
          <button 
            className="nav-btn" 
            onClick={() => window.location.href = '/'}
            title="Visitar Sitio Web"
          >
            <FontAwesomeIcon icon={faGlobe} />
            <span className="nav-label">Volver al sitio</span>
          </button>
        </div>
      </div>

      {/* ===== CONTENIDO PRINCIPAL ===== */}
      <div className="login-content">
        {/* Lado Izquierdo: Ilustración y Marca */}
        <div className="login-illustration">
          <div className="illustration-overlay"></div>
          {/*Imagen principal de fondo */}
          <img src="/imagen/prin.png" alt="INDUSYNC CONNECT Dashboard" className="login-imagen" />
          <div className="titulo-container">
            <h1>SOLUCIONES INDUSYNC</h1>
            <h1>S.A.S.</h1>
            <div className="brand-line"></div>
            <div className="feature-badges">
              <span className="badge"><FontAwesomeIcon icon={faShieldHalved} /> IoT Industrial</span>
              <span className="badge"><FontAwesomeIcon icon={faSpinner} className="fa-spin-slow" /> Machine Learning</span>
              <span className="badge"><FontAwesomeIcon icon={faGlobe} /> Analytics</span>
            </div>
          </div>
        </div>

        {/* Lado Derecho: Formulario */}
        <div className="login-container">
          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-header">
              <h2>Bienvenido</h2>
              <p className="login-subtitulo">Monitoreo predictivo de maquinaria industrial</p>
            </div>

            {error && (
              <div className="error-message">
                <FontAwesomeIcon icon={faExclamationTriangle} className="error-icon" />
                <span>{error}</span>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="email">
                <FontAwesomeIcon icon={faEnvelope} className="label-icon" />
                Correo electrónico
              </label>
              <div className="input-wrapper">
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="usuario@empresa.com"
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">
                <FontAwesomeIcon icon={faLock} className="label-icon" />
                Contraseña
              </label>
              <div className="input-wrapper password-wrapper">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <button 
                  type="button" 
                  className="toggle-password"
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
                </button>
              </div>
              <button 
                type="button" 
                className="forgot-password"
                onClick={() => setShowRecovery(true)}
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>

            <button type="submit" disabled={loading} className="btn-login">
              {loading ? (
                <span className="loading-text">
                  <FontAwesomeIcon icon={faSpinner} spin />
                  Verificando credenciales...
                </span>
              ) : (
                <span>
                  Iniciar Sesión
                  <FontAwesomeIcon icon={faRightToBracket} className="btn-arrow" />
                </span>
              )}
            </button>
          </form>

          <div className="login-footer">
            <p>© 2026 Soluciones Indusync S.A.S. </p>
            <p className="contact-info">
              <FontAwesomeIcon icon={faLocationDot} /> Bogotá, Colombia
            </p>
          </div>
        </div>
      </div>

      {/* ===== MODAL DE RECUPERACIÓN DE CONTRASEÑA ===== */}
      {showRecovery && (
        <div className="recovery-modal-overlay" onClick={() => setShowRecovery(false)}>
          <div className="recovery-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="recovery-header">
              <FontAwesomeIcon icon={faKey} className="recovery-icon" />
              <h3>Recuperar Contraseña</h3>
            </div>
            <p>Ingresa tu correo corporativo registrado y te enviaremos un enlace seguro para restablecer tu acceso.</p>
            
            <form onSubmit={handleRecovery}>
              <div className="form-group">
                <label htmlFor="recovery-email">
                  <FontAwesomeIcon icon={faEnvelope} className="label-icon" />
                  Correo electrónico
                </label>
                <input
                  id="recovery-email"
                  type="email"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="tu@empresa.com"
                  required
                />
              </div>
              
              <div className="recovery-buttons">
                <button 
                  type="button" 
                  className="btn-cancel" 
                  onClick={() => setShowRecovery(false)}
                  disabled={recoveryLoading}
                >
                  <FontAwesomeIcon icon={faArrowLeft} /> Cancelar
                </button>
                <button 
                  type="submit" 
                  className="btn-send"
                  disabled={recoveryLoading}
                >
                  {recoveryLoading ? (
                    <><FontAwesomeIcon icon={faSpinner} spin /> Enviando...</>
                  ) : (
                    <>Enviar instrucciones <FontAwesomeIcon icon={faRightToBracket} /></>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;