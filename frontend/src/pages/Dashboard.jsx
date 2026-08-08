import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../hooks/useAuth';

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [devices, setDevices] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [kpis, setKpis] = useState({
    totalDevices: 0,
    activeDevices: 0,
    pendingAlerts: 0,
    availability: 0
  });

  // Cargar datos
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('token');
        
        if (!token) {
          navigate('/login');
          return;
        }

        // Simulación de datos (conectar con tu backend después)
        setDevices([
          { id: 1, nombre: 'Bomba 1', estado: 'ACTIVO' },
          { id: 2, nombre: 'Bomba 2', estado: 'ACTIVO' },
          { id: 3, nombre: 'Bomba 3', estado: 'MANTENIMIENTO' }
        ]);
        
        setAlerts([
          { id: 1, tipo: 'Temperatura alta', severidad: 'CRITICA', resuelto: false },
          { id: 2, tipo: 'Vibración excesiva', severidad: 'ALTA', resuelto: false }
        ]);

        setKpis({
          totalDevices: 3,
          activeDevices: 2,
          pendingAlerts: 2,
          availability: 95
        });

        setError(null);
      } catch (err) {
        console.error('Error:', err);
        setError('Error al cargar los datos');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [navigate]);

  // Mostrar loading
  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner"></div>
        <p>Cargando dashboard...</p>
      </div>
    );
  }

  // Mostrar error
  if (error) {
    return (
      <div className="dashboard-error">
        <span className="error-icon">⚠️</span>
        <p>{error}</p>
        <button onClick={() => window.location.reload()}>Reintentar</button>
      </div>
    );
  }

  // Mostrar Dashboard
  return (
    <div className="dashboard-container">
      {/* Header */}
      <header className="dashboard-header">
        <h1>INDUSYNC CONNECT</h1>
        <div className="user-info">
          <span>{user?.nombre_usuario || 'Usuario'}</span>
          <button onClick={logout} className="logout-btn">Cerrar Sesión</button>
        </div>
      </header>

      <div className="dashboard-main">
        {/* Sidebar */}
        <aside className="sidebar">
          <nav>
            <ul>
              <li className="active">📊 Dashboard</li>
              <li>🖥️ Dispositivos</li>
              <li>🔔 Alertas</li>
              <li>🔧 Mantenimiento</li>
              <li>⚙️ Configuración</li>
            </ul>
          </nav>
        </aside>

        {/* Contenido principal */}
        <div className="dashboard-content">
          {/* KPIs */}
          <div className="kpi-grid">
            <div className="kpi-card">
              <h3>{kpis.totalDevices}</h3>
              <p>Total Máquinas</p>
            </div>
            <div className="kpi-card">
              <h3>{kpis.activeDevices}</h3>
              <p>Activas</p>
            </div>
            <div className="kpi-card">
              <h3>{kpis.pendingAlerts}</h3>
              <p>Alertas Pendientes</p>
            </div>
            <div className="kpi-card">
              <h3>{kpis.availability}%</h3>
              <p>Disponibilidad</p>
            </div>
          </div>

          {/* Tabla de dispositivos */}
          <div className="table-card">
            <h3>🖥️ Dispositivos</h3>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nombre</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {devices.map(device => (
                  <tr key={device.id}>
                    <td>{device.id}</td>
                    <td>{device.nombre}</td>
                    <td>
                      <span className={`status-badge ${device.estado.toLowerCase()}`}>
                        {device.estado}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Últimas alertas */}
          <div className="alerts-card">
            <h3>🔔 Últimas Alertas</h3>
            {alerts.length === 0 ? (
              <p className="no-data">No hay alertas</p>
            ) : (
              <ul>
                {alerts.map(alert => (
                  <li key={alert.id} className={`alert-item ${alert.severidad.toLowerCase()}`}>
                    <span>{alert.tipo}</span>
                    <span className="severity">{alert.severidad}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;