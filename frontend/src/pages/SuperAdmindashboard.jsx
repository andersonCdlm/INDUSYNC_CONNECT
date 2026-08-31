/* ============================================================
  SuperAdminDashboard.jsx — Panel del administrador
  ============================================================ */
import React, { useState, useEffect } from 'react';
import './Dashboard.css';
import './SuperadminDashboard.css';
import AdminNavBar from '../components/Adminnavbar.jsx';

import ResumenKPIs from '../components/admin/ResumenKPIs.jsx';
import SuscripcionesTable from '../components/admin/SuscripcionesTable.jsx';
import FacturacionTable from '../components/admin/FacturacionTable.jsx';
import FlotaTable from '../components/admin/FlotaTable.jsx';
import AlertasTable from '../components/admin/AlertasTable.jsx';
import UsuariosPorEmpresa from '../components/admin/UsuariosPorEmpresa.jsx';

import { fetchOverview } from '../services/adminApi';

const CARRUSEL_IMAGENES = {
  resumen: [
    { url: '/imagenes/carrusel/resumen-1.png', alt: 'Métricas de negocio' },
    { url: '/imagenes/carrusel/resumen-2.png', alt: 'KPIs en tiempo real' },
    { url: '/imagenes/carrusel/resumen-3.png', alt: 'Dashboard financiero' }
  ],
  suscripciones: [
    { url: '/imagenes/carrusel/suscripciones-1.png', alt: 'Gestión de suscripciones' },
    { url: '/imagenes/carrusel/suscripciones-2.png', alt: 'Planes empresariales' },
    { url: '/imagenes/carrusel/suscripciones-3.png', alt: 'Empresas cliente' }
  ],
  facturacion: [
    { url: '/imagenes/carrusel/facturacion-1.png', alt: 'Control de facturación' },
    { url: '/imagenes/carrusel/facturacion-2.png', alt: 'Facturas en riesgo' },
    { url: '/imagenes/carrusel/facturacion-3.png', alt: 'Gestión de pagos' }
  ],
  flota: [
    { url: '/imagenes/carrusel/flota-1.png', alt: 'Monitoreo de flota IoT' },
    { url: '/imagenes/carrusel/flota-2.png', alt: 'Dispositivos conectados' },
    { url: '/imagenes/carrusel/flota-3.png', alt: 'Máquinas en tiempo real' }
  ],
  alertas: [
    { url: '/imagenes/carrusel/alertas-1.png', alt: 'Sistema de alertas' },
    { url: '/imagenes/carrusel/alertas-2.png', alt: 'Alertas críticas' },
    { url: '/imagenes/carrusel/alertas-3.png', alt: 'Notificaciones' }
  ],
  usuarios: [
    { url: '/imagenes/carrusel/usuarios-1.png', alt: 'Gestión de usuarios' },
    { url: '/imagenes/carrusel/usuarios-2.png', alt: 'Control de acceso' },
    { url: '/imagenes/carrusel/usuarios-3.png', alt: 'Roles y permisos' }
  ]
};

// Genera un placeholder LOCAL (SVG en memoria, sin red) — reemplaza
// la dependencia de via.placeholder.com que estaba causando el bucle de errores.
const placeholderLocal = (texto) => {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="300">
      <rect width="100%" height="100%" fill="#0e1a2c"/>
      <text x="50%" y="50%" fill="#ffffff" font-size="28" font-family="sans-serif"
            text-anchor="middle" dominant-baseline="middle">${texto}</text>
    </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};

// onError seguro — solo reemplaza UNA vez (con data-fallback-aplicado),
// evitando el ciclo infinito de reintentos.
const handleImgError = (e, alt) => {
  if (e.target.dataset.fallbackAplicado) return; // ya se reemplazó, no reintentar
  e.target.dataset.fallbackAplicado = 'true';
  e.target.src = placeholderLocal(alt);
};

const SuperAdminDashboard = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('resumen');
  const [carouselIndex, setCarouselIndex] = useState(0);

  const cargarOverview = async () => {
    try {
      const d = await fetchOverview();
      console.log('✅ Datos recibidos del backend:', d);
      setData(d);
    } catch (err) {
      console.error('❌ Error cargando panel:', err);
      setError(
        err?.response?.status === 403
          ? 'Este panel es solo para el administrador de la plataforma.'
          : 'No se pudo cargar el panel. Intenta de nuevo.'
      );
    }
  };

  useEffect(() => {
    cargarOverview();
  }, []);

  // Carrusel auto-play (solo cuando hay imágenes)
  useEffect(() => {
    const imagenes = CARRUSEL_IMAGENES[tab] || [];
    if (imagenes.length === 0) return;

    const timer = setInterval(() => {
      setCarouselIndex((prev) => (prev + 1) % imagenes.length);
    }, 4000);

    return () => clearInterval(timer);
  }, [tab]);

  // Resetear índice al cambiar pestaña
  useEffect(() => {
    setCarouselIndex(0);
  }, [tab]);

  const handleLogout = () => {
    if (window.confirm('¿Estás seguro que deseas cerrar sesión?')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
  };

  if (error) return <div className="cargando">{error}</div>;
  if (!data) return <div className="cargando">Cargando panel…</div>;

  // Extraer datos con valores por defecto
  const {
    empresas = [],
    mrr = {},
    facturacionRiesgo = [],
    flota = {},
    maquinasMudas = [],
    alertasCriticas = [],
    usuarios = []
  } = data;

  const imagenesActuales = CARRUSEL_IMAGENES[tab] || [];

  return (
    <div className="dash">
      <main className="content sa-contenido">
        {/* HEADER */}
        <div className="sa-header">
          <div className="sa-header-left">
            <img
              src="/imagenes/logo-indusync.png"
              alt="Logo INDUSYNC"
              className="sa-logo"
              onError={(e) => { e.target.style.display = 'none'; }}
            />
            <div className="sa-header-text">
              <h2>Panel del Administrador</h2>
              <span className="pill activo">SOLUCIONES INDUSYNC S.A.S.</span>
            </div>
          </div>
          <button
            className="btn-cerrar-sesion"
            onClick={handleLogout}
            title="Cerrar sesión"
          >
            Cerrar Sesión
          </button>
        </div>

        {/* MENÚ */}
        <AdminNavBar
          activeTab={tab}
          onTabChange={setTab}
          badges={{
            facturacion: facturacionRiesgo.length,
            flota: maquinasMudas.length,
            alertas: alertasCriticas.length,
          }}
        />

        {/* CONTENIDO POR PESTAÑA */}
        {tab === 'resumen' && <ResumenKPIs mrr={mrr} flota={flota} />}
        {tab === 'suscripciones' && (
          <SuscripcionesTable empresas={empresas} onCambio={cargarOverview} />
        )}
        {tab === 'facturacion' && <FacturacionTable facturacionRiesgo={facturacionRiesgo} />}
        {tab === 'flota' && <FlotaTable maquinasMudas={maquinasMudas} onCambio={cargarOverview} />}
        {tab === 'alertas' && <AlertasTable alertasCriticas={alertasCriticas} />}
        {tab === 'usuarios' && <UsuariosPorEmpresa usuarios={usuarios} onCambio={cargarOverview} />}

        {/* CARRUSEL */}
        {imagenesActuales.length > 0 && (
          <div className="carrusel-container">
            <div className="carrusel-slides">
              {imagenesActuales.map((img, index) => (
                <div
                  key={index}
                  className={`carrusel-slide ${index === carouselIndex ? 'active' : ''}`}
                >
                  <img
                    src={img.url}
                    alt={img.alt}
                    onError={(e) => handleImgError(e, img.alt)}
                  />
                  <div className="carrusel-caption">{img.alt}</div>
                </div>
              ))}
            </div>

            <button
              className="carrusel-btn prev"
              onClick={() => setCarouselIndex((prev) =>
                prev === 0 ? imagenesActuales.length - 1 : prev - 1
              )}
            >
              ‹
            </button>
            <button
              className="carrusel-btn next"
              onClick={() => setCarouselIndex((prev) =>
                (prev + 1) % imagenesActuales.length
              )}
            >
              ›
            </button>

            <div className="carrusel-indicators">
              {imagenesActuales.map((_, index) => (
                <button
                  key={index}
                  className={`indicator ${index === carouselIndex ? 'active' : ''}`}
                  onClick={() => setCarouselIndex(index)}
                />
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default SuperAdminDashboard;