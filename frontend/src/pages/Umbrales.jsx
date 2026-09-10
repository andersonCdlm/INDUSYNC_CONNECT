/* ============================================================
  Umbrales.jsx — Gestión de Umbrales ADMIN_EMPRESA
  INDUSYNC CONNECT
  ============================================================ */

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faCog, faTemperatureHalf, faGaugeHigh, faMobileScreenButton,
  faCheckCircle, faSpinner, faFloppyDisk, faCircleInfo
} from '@fortawesome/free-solid-svg-icons';
import './Umbrales.css';

const API_MANAGE = 'http://localhost:3000';

const Umbrales = () => {
  const [umbrales, setUmbrales] = useState({
    temperatura_max: 90,
    temperatura_min: 20,
    presion_max: 250,
    presion_min: 50,
    vibracion_max: 5.0,
    vibracion_min: 0.1
  });
  const [loading, setLoading] = useState(false);
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    cargarUmbrales();
  }, []);

  const cargarUmbrales = async () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    
    try {
      const response = await axios.get(`${API_MANAGE}/api/umbrales/${user.id_empresa}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.data.data) {
        setUmbrales(response.data.data);
      }
    } catch (error) {
      console.error('Error cargando umbrales:', error);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setUmbrales(prev => ({
      ...prev,
      [name]: parseFloat(value) || 0
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    
    try {
      await axios.post(`${API_MANAGE}/api/umbrales`, {
        id_empresa: user.id_empresa,
        ...umbrales
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setGuardado(true);
      setTimeout(() => setGuardado(false), 3000);
    } catch (error) {
      console.error('Error guardando umbrales:', error);
      alert('Error al guardar los umbrales');
    } finally {
      setLoading(false);
    }
  };

  // Calcular porcentajes para las barras de rango
  const getRangePercentage = (min, max, totalMin, totalMax) => {
    const range = totalMax - totalMin;
    const left = ((min - totalMin) / range) * 100;
    const right = 100 - ((max - totalMin) / range) * 100;
    return { left: `${left}%`, right: `${right}%` };
  };

  return (
    <div className="umbrales-container">
      {/* ===== HEADER UNIFICADO ESTILO DISPOSITIVOS ===== */}
      <div className="disp-header-card">
        <div className="disp-header-content">
          <div className="disp-header-icon">
            <FontAwesomeIcon icon={faCog} />
          </div>
          <div className="disp-header-info">
            <h1>Configuración de Umbrales</h1>
            <p>Define los límites para las alertas de tus máquinas</p>
          </div>
          <div className="disp-header-actions">
            {guardado && (
              <div className="alerta-exito">
                <FontAwesomeIcon icon={faCheckCircle} /> 
                Umbrales guardados
              </div>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="umbrales-form">
        <div className="umbrales-grid">
          {/* TEMPERATURA */}
          <div className="umbral-card umbral-card-temperatura">
            <div className="umbral-header">
              <span className="umbral-icon">
                <FontAwesomeIcon icon={faTemperatureHalf} />
              </span>
              <h3>Temperatura</h3>
            </div>
            <div className="umbral-inputs">
              <div className="input-group">
                <label>Mínimo (°C)</label>
                <input
                  type="number"
                  name="temperatura_min"
                  value={umbrales.temperatura_min}
                  onChange={handleChange}
                  step="0.1"
                />
              </div>
              <div className="input-group">
                <label>Máximo (°C)</label>
                <input
                  type="number"
                  name="temperatura_max"
                  value={umbrales.temperatura_max}
                  onChange={handleChange}
                  step="0.1"
                />
              </div>
            </div>
            <div className="umbral-range">
              <div className="range-bar">
                <div 
                  className="range-fill" 
                  style={getRangePercentage(umbrales.temperatura_min, umbrales.temperatura_max, 0, 150)}
                ></div>
              </div>
              <div className="range-labels">
                <span>{umbrales.temperatura_min}°C</span>
                <span>{umbrales.temperatura_max}°C</span>
              </div>
            </div>
          </div>

          {/* PRESIÓN */}
          <div className="umbral-card umbral-card-presion">
            <div className="umbral-header">
              <span className="umbral-icon">
                <FontAwesomeIcon icon={faGaugeHigh} />
              </span>
              <h3>Presión</h3>
            </div>
            <div className="umbral-inputs">
              <div className="input-group">
                <label>Mínimo (Bar)</label>
                <input
                  type="number"
                  name="presion_min"
                  value={umbrales.presion_min}
                  onChange={handleChange}
                  step="0.1"
                />
              </div>
              <div className="input-group">
                <label>Máximo (Bar)</label>
                <input
                  type="number"
                  name="presion_max"
                  value={umbrales.presion_max}
                  onChange={handleChange}
                  step="0.1"
                />
              </div>
            </div>
            <div className="umbral-range">
              <div className="range-bar">
                <div 
                  className="range-fill"
                  style={getRangePercentage(umbrales.presion_min, umbrales.presion_max, 0, 400)}
                ></div>
              </div>
              <div className="range-labels">
                <span>{umbrales.presion_min} Bar</span>
                <span>{umbrales.presion_max} Bar</span>
              </div>
            </div>
          </div>

          {/* VIBRACIÓN */}
          <div className="umbral-card umbral-card-vibracion">
            <div className="umbral-header">
              <span className="umbral-icon">
                <FontAwesomeIcon icon={faMobileScreenButton} />
              </span>
              <h3>Vibración</h3>
            </div>
            <div className="umbral-inputs">
              <div className="input-group">
                <label>Mínimo (g)</label>
                <input
                  type="number"
                  name="vibracion_min"
                  value={umbrales.vibracion_min}
                  onChange={handleChange}
                  step="0.01"
                />
              </div>
              <div className="input-group">
                <label>Máximo (g)</label>
                <input
                  type="number"
                  name="vibracion_max"
                  value={umbrales.vibracion_max}
                  onChange={handleChange}
                  step="0.01"
                />
              </div>
            </div>
            <div className="umbral-range">
              <div className="range-bar">
                <div 
                  className="range-fill"
                  style={getRangePercentage(umbrales.vibracion_min, umbrales.vibracion_max, 0, 10)}
                ></div>
              </div>
              <div className="range-labels">
                <span>{umbrales.vibracion_min} g</span>
                <span>{umbrales.vibracion_max} g</span>
              </div>
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button 
            type="submit" 
            className="btn-guardar"
            disabled={loading}
          >
            <FontAwesomeIcon icon={loading ? faSpinner : faFloppyDisk} spin={loading} />
            {loading ? ' Guardando...' : ' Guardar Umbrales'}
          </button>
        </div>
      </form>

      <div className="info-umbrales">
        <h3>
          <FontAwesomeIcon icon={faCircleInfo} /> 
          ¿Cómo funcionan los umbrales?
        </h3>
        <ul>
          <li>Si una lectura supera el <strong>máximo</strong> o cae por debajo del <strong>mínimo</strong>, se generará una alerta.</li>
          <li>Las alertas se enviarán automáticamente a los usuarios con rol de administrador.</li>
          <li>Puedes ajustar estos valores en cualquier momento según las condiciones operativas.</li>
        </ul>
      </div>
    </div>
  );
};

export default Umbrales;