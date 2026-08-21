/* ============================================================
  Login.jsx — Interfaz de Inicio de Sesión (INDUSYNC CONNECT)
  Autor: Luis Anderson Tique Pinto
  ============================================================ */

import React, { useState } from 'react';
import axios from 'axios';
import './Login.css';
import '../App.css';   // ✔ sube a src/ donde sí vive App.css

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
      
      // Guardamos credenciales en el navegador
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));

      // REDIRECCIÓN INTELIGENTE SEGÚN EL ROL:
      if (user.role === 'ADMIN_INDUSYNC') {
        window.location.href = '/super-admin'; // Dueño del SaaS -> Dashboard Global / Super-Admin
      } else {
        window.location.href = '/dashboard';   // ADMIN_EMPRESA y TECNICO -> Panel de Control de flota
      }

    } catch (error) {
      setError(error.response?.data?.message || 'Credenciales incorrectas');
      console.error('Error de login:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-illustration">
        <img src="/imagen/prin.png" alt="INDUSYNC CONNECT" className="login-imagen" />
      <div className="titulo-container">
        <h1>SOLUCIONES INDUSYNC</h1>
        <h1>S.A.S.</h1>
      </div>
      </div>

      <div className="login-container">
        <form onSubmit={handleSubmit} className="login-form">
          <h2>INDUSYNC CONNECT</h2>
          <p className="login-subtitulo">Monitoreo predictivo de maquinaria industrial</p>

          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" disabled={loading}>
            {loading ? 'Cargando...' : 'Iniciar Sesión'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;