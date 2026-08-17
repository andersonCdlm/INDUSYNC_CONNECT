/* ============================================================
  Suscripciones.jsx — Planes de suscripción de INDUSYNC CONNECT
  Autor: Luis Anderson Tique Pinto
  ============================================================ */

import React from 'react';
import { Link } from 'react-router-dom';
import './Suscripciones.css';

const PLANES = [
  {
    id: 'basico',
    icono: '📡',
    nombre: 'Básico',
    descripcion: 'Para flotas pequeñas empezando a digitalizarse',
    precio: '600.000',
    maquinas: 'Hasta 3 máquinas',
    destacado: false,
    caracteristicas: [
      'Monitoreo en tiempo real',
      'Alertas por WhatsApp',
      'Historial de últimas 10 alertas',
      'Soporte 8am - 6pm',
    ],
  },
  {
    id: 'profesional',
    icono: '📊',
    nombre: 'Profesional',
    descripcion: 'El plan más elegido por empresas de alquiler',
    precio: '1.300.000',
    maquinas: 'Hasta 8 máquinas',
    destacado: true,
    caracteristicas: [
      'Todo lo del plan Básico',
      'MTBF y MTTR por máquina',
      'Hoja de vida digital de cada equipo',
      'Reportes mensuales automáticos',
    ],
  },
  {
    id: 'corporativo',
    icono: '🏭',
    nombre: 'Corporativo',
    descripcion: 'Para operaciones con flota crítica',
    precio: '2.200.000',
    maquinas: 'Hasta 14 máquinas',
    destacado: false,
    caracteristicas: [
      'Todo lo del plan Profesional',
      'Visitas técnicas en campo',
      'Múltiples usuarios y roles',
      'Soporte prioritario 24/7',
    ],
  },
];

const Suscripciones = () => {
  return (
    <div className="susc">
      <div className="susc-head">
        <p className="susc-eyebrow">Suscripción mensual · sin permanencia</p>
        <h1>Planes de suscripción</h1>
        <p className="susc-subtitulo">
          El kit de instalación de sensores ($730.000 por máquina) se cotiza
          aparte. Cada plan cubre monitoreo, alertas y soporte continuo.
        </p>
      </div>

      <div className="susc-grid">
        {PLANES.map((plan) => (
          <div key={plan.id} className={`susc-card ${plan.destacado ? 'susc-card-destacado' : ''}`}>
            {plan.destacado && <span className="susc-badge">Más elegido</span>}

            <div className="susc-icono">{plan.icono}</div>
            <h2 className="susc-nombre">{plan.nombre}</h2>
            <p className="susc-descripcion">{plan.descripcion}</p>

            <div className="susc-precio">
              <span className="susc-moneda">$</span>
              <span className="susc-monto">{plan.precio}</span>
              <span className="susc-periodo">/mes</span>
            </div>
            <p className="susc-maquinas">🖥️ {plan.maquinas}</p>

            <ul className="susc-lista">
              {plan.caracteristicas.map((c) => (
                <li key={c}>
                  <span className="susc-check">✔</span>
                  {c}
                </li>
              ))}
            </ul>

            <button className={plan.destacado ? 'susc-btn susc-btn-primario' : 'susc-btn susc-btn-secundario'}>
              Elegir {plan.nombre}
            </button>
          </div>
        ))}
      </div>

      <div className="susc-pie">
        <p>¿No estás seguro cuál plan se ajusta a tu flota?</p>
        <a href="https://wa.me/573506250158" target="_blank" rel="noreferrer" className="susc-link">
          💬 Habla con nosotros por WhatsApp
        </a>
      </div>

      <Link to="/" className="susc-volver">← Volver al inicio</Link>
    </div>
  );
};

export default Suscripciones;