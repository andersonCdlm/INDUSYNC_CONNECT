/* ============================================================
  Home.jsx — Página principal (landing) de INDUSYNC CONNECT
  Autor: Luis Anderson Tique Pinto
  ============================================================ */

import React from 'react';
import { Link } from 'react-router-dom';
import './Home.css';

const Home = () => {
  return (
    <div className="home">
      {/* ===== NAVBAR ===== */}
      <header className="home-nav">
        <div className="home-nav-inner">
          <div className="home-marca">
            <span className="home-marca-nombre">INDUSYNC</span>
            <span className="home-marca-sub">CONNECT</span>
          </div>
          <nav className="home-nav-links">
            <a href="#nosotros">Nosotros</a>
            <a href="#servicios">Servicios</a>
            <a href="#ubicacion">Ubicación</a>
          </nav>
          <Link to="/login" className="home-btn-ingresar">Iniciar sesión</Link>
        </div>
      </header>

      {/* ===== HERO ===== */}
      <section className="home-hero">
        <div className="home-hero-texto">
          <p className="home-eyebrow">Mantenimiento predictivo · sector construcción Bogotá</p>
          <h1>Deja de reparar tu maquinaria a ciegas</h1>
          <p className="home-hero-desc">
            Sensores IoT y analítica predictiva que avisan antes de la falla,
            no después. Diseñado para empresas que operan maquinaria pesada
            en Bogotá.
          </p>
          <div className="home-hero-botones">
            <Link to="/suscripciones" className="home-btn-primario">Plan de Suscripciones</Link>
            <a href="#servicios" className="home-btn-secundario">Ver servicios</a>
          </div>
          <div className="home-hero-stats">
            <div><strong>85%</strong><span>ha sufrido pérdidas por fallas</span></div>
            <div><strong>30%</strong><span>reducción en costos de mantenimiento</span></div>
            <div><strong>99.5%</strong><span>disponibilidad garantizada (SLA)</span></div>
          </div>
        </div>
        <div className="home-hero-imagen">
          <img src="/imagen/prin.png" alt="Monitoreo industrial INDUSYNC CONNECT" />
        </div>
      </section>

      {/* ===== NOSOTROS ===== */}
      <section id="nosotros" className="home-seccion home-nosotros">
        <div className="home-seccion-head">
          <p className="home-eyebrow">Quiénes somos</p>
          <h2>SOLUCIONES INDUSYNC S.A.S.</h2>
        </div>
        <div className="home-nosotros-grid">
          <p className="home-nosotros-texto">
            Somos una empresa bogotana dedicada al monitoreo predictivo de
            maquinaria industrial mediante sensores IoT. Ayudamos a empresas
            de alquiler y operación de maquinaria pesada a anticipar fallas
            antes de que ocurran, reduciendo tiempos muertos y costos de
            reparación imprevistos.
          </p>
          <div className="home-nosotros-valores">
            <div className="home-valor">
              <span className="home-valor-icono">🎯</span>
              <div>
                <h4>Misión</h4>
                <p>Digitalizar el mantenimiento industrial con datos en tiempo real.</p>
              </div>
            </div>
            <div className="home-valor">
              <span className="home-valor-icono">🚀</span>
              <div>
                <h4>Visión</h4>
                <p>Ser el estándar de monitoreo predictivo para maquinaria pesada en Colombia.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== SERVICIOS ===== */}
      <section id="servicios" className="home-seccion home-servicios">
        <div className="home-seccion-head">
          <p className="home-eyebrow">Lo que ofrecemos</p>
          <h2>Servicios</h2>
        </div>
        <div className="home-servicios-grid">
          <div className="home-servicio-card">
            <span className="home-servicio-icono">📡</span>
            <h3>Instalación de sensores IoT</h3>
            <p>Kit de presión, temperatura y vibración instalado en su maquinaria en 2-3 horas.</p>
          </div>
          <div className="home-servicio-card">
            <span className="home-servicio-icono">📊</span>
            <h3>Monitoreo en tiempo real</h3>
            <p>Dashboard con estado de flota, MTBF y MTTR actualizado al segundo.</p>
          </div>
          <div className="home-servicio-card">
            <span className="home-servicio-icono">🔔</span>
            <h3>Alertas predictivas</h3>
            <p>Notificaciones por WhatsApp y correo antes de que la falla ocurra.</p>
          </div>
          <div className="home-servicio-card">
            <span className="home-servicio-icono">🛠️</span>
            <h3>Mantenimiento y soporte</h3>
            <p>Gestión de órdenes de trabajo y visitas técnicas en campo.</p>
          </div>
        </div>
      </section>

      {/* ===== UBICACIÓN ===== */}
      <section id="ubicacion" className="home-seccion home-ubicacion">
        <div className="home-seccion-head">
          <p className="home-eyebrow">Dónde estamos</p>
          <h2>Ubicación</h2>
        </div>
        <div className="home-ubicacion-grid">
          <div className="home-ubicacion-datos">
            <div className="home-ubicacion-item">
              <span>📍</span>
              <div>
                <h4>Dirección</h4>
                <p>Puente Aranda, Bogotá, Colombia</p>
              </div>
            </div>
            <div className="home-ubicacion-item">
              <span>📞</span>
              <div>
                <h4>Teléfono</h4>
                <p>+57 350 625 0158</p>
              </div>
            </div>
            <div className="home-ubicacion-item">
              <span>✉️</span>
              <div>
                <h4>Correo</h4>
                <p>contacto@indusync.com.co</p>
              </div>
            </div>
            <a
              href="https://wa.me/573506250158"
              target="_blank"
              rel="noreferrer"
              className="home-btn-primario"
            >
              Escribir por WhatsApp
            </a>
          </div>
          <div className="home-ubicacion-mapa">
            <iframe
              title="Ubicación INDUSYNC CONNECT"
              src="https://www.google.com/maps?q=Puente+Aranda,Bogot%C3%A1&output=embed"
              loading="lazy"
              allowFullScreen
            />
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="home-footer">
        <p>SOLUCIONES INDUSYNC S.A.S. — Bogotá, Puente Aranda</p>
        <Link to="/login">Ingresar a la plataforma</Link>
      </footer>
    </div>
  );
};

export default Home;