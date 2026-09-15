/* ============================================================
  Umbrales.jsx — Gestión de Umbrales ADMIN_EMPRESA
  INDUSYNC CONNECT
  ============================================================ */

import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faCog, faTemperatureHalf, faGaugeHigh, faWaveSquare,
  faCheckCircle, faSpinner, faFloppyDisk, faCircleInfo,
  faExclamationTriangle, faArrowRight
} from '@fortawesome/free-solid-svg-icons';
import './Umbrales.css';

const API_MANAGE = 'http://localhost:3000';

// Configuración de rangos válidos por tipo
const CONFIG_UMBRALES = {
  temperatura: { min: 0, max: 150, unidad: '°C', paso: 0.1, icono: faTemperatureHalf, color: 'temperatura' },
  presion: { min: 0, max: 400, unidad: 'Bar', paso: 0.1, icono: faGaugeHigh, color: 'presion' },
  vibracion: { min: 0, max: 10, unidad: 'g', paso: 0.01, icono: faWaveSquare, color: 'vibracion' }
};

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
  const [error, setError] = useState(null);
  const [validaciones, setValidaciones] = useState({});
  const [dragging, setDragging] = useState({ tipo: null, handle: null });
  
  const rangeRefs = useRef({});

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
      setError('No se pudieron cargar los umbrales actuales');
    }
  };

  const validarUmbral = (tipo, valor, esMinimo) => {
    const config = CONFIG_UMBRALES[tipo];
    const valorNum = parseFloat(valor);
    
    if (isNaN(valorNum)) return { valido: false, mensaje: 'Valor inválido' };
    if (valorNum < config.min) return { valido: false, mensaje: `Mínimo: ${config.min}${config.unidad}` };
    if (valorNum > config.max) return { valido: false, mensaje: `Máximo: ${config.max}${config.unidad}` };
    
    const otroValor = esMinimo ? umbrales[`${tipo}_max`] : umbrales[`${tipo}_min`];
    
    if (esMinimo && valorNum >= otroValor) {
      return { valido: false, mensaje: `Debe ser menor que el máximo (${otroValor}${config.unidad})` };
    }
    if (!esMinimo && valorNum <= otroValor) {
      return { valido: false, mensaje: `Debe ser mayor que el mínimo (${otroValor}${config.unidad})` };
    }
    
    return { valido: true, mensaje: '' };
  };

  const handleChange = (e, tipo, esMinimo) => {
    const { name, value } = e.target;
    const valorNum = parseFloat(value);
    
    setUmbrales(prev => ({
      ...prev,
      [name]: valorNum || 0
    }));
    
    const validacion = validarUmbral(tipo, value, esMinimo);
    setValidaciones(prev => ({
      ...prev,
      [name]: validacion
    }));
  };

  // Manejar arrastre de handles
  const handleMouseDown = (tipo, esMinimo, e) => {
    e.preventDefault();
    setDragging({ tipo, handle: esMinimo ? 'min' : 'max' });
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!dragging.tipo) return;

      const rangeBar = rangeRefs.current[dragging.tipo];
      if (!rangeBar) return;

      const rect = rangeBar.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
      
      const config = CONFIG_UMBRALES[dragging.tipo];
      const value = config.min + (percentage / 100) * (config.max - config.min);
      const roundedValue = Math.round(value / config.paso) * config.paso;
      
      const fieldKey = dragging.handle === 'min' ? `${dragging.tipo}_min` : `${dragging.tipo}_max`;
      
      setUmbrales(prev => {
        const newValue = dragging.handle === 'min' 
          ? { ...prev, [fieldKey]: Math.min(roundedValue, prev[`${dragging.tipo}_max`] - config.paso) }
          : { ...prev, [fieldKey]: Math.max(roundedValue, prev[`${dragging.tipo}_min`] + config.paso) };
        return newValue;
      });
    };

    const handleMouseUp = () => {
      if (dragging.tipo) {
        const config = CONFIG_UMBRALES[dragging.tipo];
        const fieldKey = dragging.handle === 'min' ? `${dragging.tipo}_min` : `${dragging.tipo}_max`;
        const validacion = validarUmbral(dragging.tipo, umbrales[fieldKey], dragging.handle === 'min');
        setValidaciones(prev => ({ ...prev, [fieldKey]: validacion }));
      }
      setDragging({ tipo: null, handle: null });
    };

    if (dragging.tipo) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [dragging, umbrales]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const campos = ['temperatura', 'presion', 'vibracion'];
    let hayErrores = false;
    const nuevasValidaciones = {};
    
    campos.forEach(tipo => {
      const validMin = validarUmbral(tipo, umbrales[`${tipo}_min`], true);
      const validMax = validarUmbral(tipo, umbrales[`${tipo}_max`], false);
      
      nuevasValidaciones[`${tipo}_min`] = validMin;
      nuevasValidaciones[`${tipo}_max`] = validMax;
      
      if (!validMin.valido || !validMax.valido) {
        hayErrores = true;
      }
    });
    
    setValidaciones(nuevasValidaciones);
    
    if (hayErrores) {
      setError('Corrija los errores antes de guardar');
      setTimeout(() => setError(null), 5000);
      return;
    }
    
    setLoading(true);
    setError(null);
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
      setError('Error al guardar los umbrales. Intente nuevamente.');
      setTimeout(() => setError(null), 5000);
    } finally {
      setLoading(false);
    }
  };

  const getRangePercentage = (min, max, totalMin, totalMax) => {
    const range = totalMax - totalMin;
    const left = ((min - totalMin) / range) * 100;
    const width = ((max - min) / range) * 100;
    return { left: `${left}%`, width: `${width}%` };
  };

  const renderUmbralCard = (tipo, label) => {
    const config = CONFIG_UMBRALES[tipo];
    const minKey = `${tipo}_min`;
    const maxKey = `${tipo}_max`;
    const minVal = umbrales[minKey];
    const maxVal = umbrales[maxKey];
    const rangeStyle = getRangePercentage(minVal, maxVal, config.min, config.max);
    
    return (
      <div className={`umbral-card umbral-card-${config.color}`} key={tipo}>
        <div className="umbral-header">
          <span className={`umbral-icon umbral-icon-${config.color}`}>
            <FontAwesomeIcon icon={config.icono} />
          </span>
          <h3>{label}</h3>
        </div>
        
        <div className="umbral-inputs">
          <div className={`input-group ${validaciones[minKey] && !validaciones[minKey].valido ? 'error' : ''}`}>
            <label>Mínimo ({config.unidad})</label>
            <input
              type="number"
              name={minKey}
              value={umbrales[minKey]}
              onChange={(e) => handleChange(e, tipo, true)}
              step={config.paso}
              min={config.min}
              max={config.max}
            />
            {validaciones[minKey] && !validaciones[minKey].valido && (
              <span className="validation-message">
                <FontAwesomeIcon icon={faExclamationTriangle} /> {validaciones[minKey].mensaje}
              </span>
            )}
          </div>
          
          <div className={`input-group ${validaciones[maxKey] && !validaciones[maxKey].valido ? 'error' : ''}`}>
            <label>Máximo ({config.unidad})</label>
            <input
              type="number"
              name={maxKey}
              value={umbrales[maxKey]}
              onChange={(e) => handleChange(e, tipo, false)}
              step={config.paso}
              min={config.min}
              max={config.max}
            />
            {validaciones[maxKey] && !validaciones[maxKey].valido && (
              <span className="validation-message">
                <FontAwesomeIcon icon={faExclamationTriangle} /> {validaciones[maxKey].mensaje}
              </span>
            )}
          </div>
        </div>
        
        <div className="umbral-range">
          <div 
            className="range-bar" 
            ref={el => rangeRefs.current[tipo] = el}
          >
            <div className="range-track"></div>
            <div 
              className={`range-fill range-fill-${config.color}`}
              style={{
                left: rangeStyle.left,
                width: rangeStyle.width
              }}
            ></div>
            <div 
              className={`range-handle range-handle-${config.color} ${dragging.tipo === tipo && dragging.handle === 'min' ? 'dragging' : ''}`}
              style={{ left: rangeStyle.left }}
              onMouseDown={(e) => handleMouseDown(tipo, true, e)}
              title={`Mínimo: ${minVal}${config.unidad}`}
            >
              <span className="handle-tooltip">{minVal}{config.unidad}</span>
            </div>
            <div 
              className={`range-handle range-handle-${config.color} ${dragging.tipo === tipo && dragging.handle === 'max' ? 'dragging' : ''}`}
              style={{ left: `calc(${rangeStyle.left} + ${rangeStyle.width})` }}
              onMouseDown={(e) => handleMouseDown(tipo, false, e)}
              title={`Máximo: ${maxVal}${config.unidad}`}
            >
              <span className="handle-tooltip">{maxVal}{config.unidad}</span>
            </div>
          </div>
          <div className="range-labels">
            <span>{config.min}{config.unidad}</span>
            <span className="range-min">{minVal}{config.unidad}</span>
            <span className="range-max">{maxVal}{config.unidad}</span>
            <span>{config.max}{config.unidad}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="umbrales-container">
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
                Umbrales guardados correctamente
              </div>
            )}
            {error && (
              <div className="alerta-error">
                <FontAwesomeIcon icon={faExclamationTriangle} /> 
                {error}
              </div>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="umbrales-form">
        <div className="umbrales-grid">
          {renderUmbralCard('temperatura', 'Temperatura')}
          {renderUmbralCard('presion', 'Presión')}
          {renderUmbralCard('vibracion', 'Vibración')}
        </div>

        <div className="form-actions">
          <button 
            type="submit" 
            className={`btn-guardar ${Object.values(validaciones).some(v => v && !v.valido) ? 'btn-disabled' : ''}`}
            disabled={loading || Object.values(validaciones).some(v => v && !v.valido)}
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
          <li>
            <FontAwesomeIcon icon={faArrowRight} size="xs" />
            Si una lectura supera el <strong>máximo</strong> o cae por debajo del <strong>mínimo</strong>, se generará una alerta automática.
          </li>
          <li>
            <FontAwesomeIcon icon={faArrowRight} size="xs" />
            Las alertas se enviarán automáticamente a los usuarios con rol de administrador.
          </li>
          <li>
            <FontAwesomeIcon icon={faArrowRight} size="xs" />
            Puedes ajustar estos valores en cualquier momento según las condiciones operativas.
          </li>
          <li>
            <FontAwesomeIcon icon={faArrowRight} size="xs" />
            Los valores deben estar dentro de los rangos permitidos mostrados en cada tarjeta.
          </li>
        </ul>
      </div>
    </div>
  );
};

export default Umbrales;