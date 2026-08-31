/* ============================================================
  Login.jsx — Inicio de Sesión INDUSYNC CONNECT)
  Autor: Luis Anderson Tique Pinto
  ============================================================ */

import React, { useState } from 'react';
import axios from 'axios';
import './Login.css';
import '../App.css';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');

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
      setError(error.response?.data?.message || 'Credenciales incorrectas');
      console.error('Error de login:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRecovery = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:3000/api/auth/recuperar-password', {
        email: recoveryEmail
      });
      alert('Se ha enviado un correo con instrucciones para restablecer tu contraseña.');
      setShowRecovery(false);
      setRecoveryEmail('');
    } catch (error) {
      alert('Error al enviar el correo. Verifica el email ingresado.');
    }
  };

  return (
    <div className="login-page">
      {/* ===== BARRA DE NAVEGACIÓN SUPERIOR CON ICONOS ===== */}
      <div className="login-navbar">
        <div className="navbar-brand">
          <h1 className="navbar-logo">INDUSYNC</h1>
          <span className="navbar-sublogo">CONNECT</span>
        </div>
        
        <div className="navbar-actions">
          <button 
            className="nav-btn" 
            onClick={() => window.location.href = '/'}
            title="Visitar Sitio Web"
          >
            <span className="nav-icon">🌐</span>
            <span className="nav-label">Web</span>
          </button>
        </div>
      </div>

      {/* ===== CONTENIDO PRINCIPAL ===== */}
      <div className="login-content">
        <div className="login-illustration">
          <img src="/imagen/prin.png" alt="INDUSYNC CONNECT" className="login-imagen" />
          <div className="titulo-container">
            <h1>SOLUCIONES INDUSYNC</h1>
            <h1>S.A.S.</h1>
            <div className="brand-line"></div>
            <div className="feature-badges">
              <span className="badge">IoT</span>
              <span className="badge">Machine Learning</span>
              <span className="badge">Analytics</span>
            </div>
          </div>
        </div>

        <div className="login-container">
          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-header">
              <h2>INDUSYNC CONNECT</h2>
              <p className="login-subtitulo">Monitoreo predictivo de maquinaria industrial</p>
            </div>

            {error && (
              <div className="error-message">
                <span className="error-icon">⚠️</span>
                {error}
              </div>
            )}

            {showRecovery && (
              <div className="recovery-modal" onClick={() => setShowRecovery(false)}>
                <div className="recovery-content" onClick={(e) => e.stopPropagation()}>
                  <h3>🔑 Recuperar Contraseña</h3>
                  <p>Ingresa tu correo corporativo y te enviaremos las instrucciones.</p>
                  <input
                    type="email"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="tu@empresa.com"
                    required
                  />
                  <div className="recovery-buttons">
                    <button type="button" className="btn-cancel" onClick={() => setShowRecovery(false)}>
                      Cancelar
                    </button>
                    <button type="button" className="btn-send" onClick={handleRecovery}>
                      Enviar
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="form-group">
              <label>
                <span className="label-icon"></span>
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="usuario@empresa.com"
              />
            </div>

            <div className="form-group">
              <label>
                <span className="label-icon"></span>
                Contraseña
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
              />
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
                  <span className="spinner"></span>
                  Verificando...
                </span>
              ) : (
                <span>
                  <span className="btn-icon"></span>
                  Iniciar Sesión
                </span>
              )}
            </button>

          </form>

          <div className="login-footer">
            <p>© 2026 Soluciones Indusync S.A.S.</p>
            <p className="contact-info">📍 Bogotá, Colombia </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;