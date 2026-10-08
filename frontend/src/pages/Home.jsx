/* ============================================================
  Home.jsx — Página principal (landing) de INDUSYNC CONNECT
========================================================= */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faChartLine, 
  faCogs, 
  faBell, 
  faTools, 
  faMapMarkerAlt, 
  faPhone, 
  faEnvelope,
  faCheckCircle,
  faArrowRight,
  faIndustry,
  faMobileAlt,
  faShieldAlt,
  faStar,
  faCheck,
  faChevronLeft,
  faChevronRight
} from '@fortawesome/free-solid-svg-icons';
import { 
  faFacebook, 
  faInstagram, 
  faTwitter, 
  faLinkedin 
} from '@fortawesome/free-brands-svg-icons';
import './Home.css';

const Home = () => {
  const [scrolled, setScrolled] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);
  const intervalRef = useRef(null);

  // Detectar scroll para navbar
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };

    window.addEventListener('scroll', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // Funciones del carrusel (memoizadas)
  const handleNextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev === 2 ? 0 : prev + 1));
  }, []);

  const handlePrevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev === 0 ? 2 : prev - 1));
  }, []);

  const goToSlide = useCallback((index) => {
    setCurrentSlide(index);
  }, []);

  // Auto-play del carrusel 
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev === 2 ? 0 : prev + 1));
    }, 5000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []); // Sin dependencias para que no se reinicie

  // Pausar carrusel al hacer hover (opcional, mejora UX)
  const handleMouseEnter = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
  };

  const handleMouseLeave = () => {
    intervalRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev === 2 ? 0 : prev + 1));
    }, 5000);
  };

  // Smooth scroll para navegación
  const handleNavClick = (e, id) => {
    e.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="home">
      {/* ===== NAVBAR ===== */}
      <header className={`home-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="home-nav-inner">
          <div className="home-marca">
            <img src="/imagen/logo.png" alt="INDUSYNC CONNECT" className="home-logo" />
          </div>
          <nav className="home-nav-links">
            <a href="#nosotros" className="nav-link" onClick={(e) => handleNavClick(e, 'nosotros')}>Nosotros</a>
            <a href="#servicios" className="nav-link" onClick={(e) => handleNavClick(e, 'servicios')}>Servicios</a>
            <a href="#beneficios" className="nav-link" onClick={(e) => handleNavClick(e, 'beneficios')}>Beneficios</a>
            <a href="#planes" className="nav-link" onClick={(e) => handleNavClick(e, 'planes')}>Planes</a>
            <a href="#ubicacion" className="nav-link" onClick={(e) => handleNavClick(e, 'ubicacion')}>Ubicación</a>
          </nav>
          <Link to="/login" className="home-btn-ingresar">
            Iniciar sesión
          </Link>
        </div>
      </header>

      {/* ===== HERO ===== */}
      <section className="home-hero">
        <div className="home-hero-content">
          <div className="home-hero-texto">
            <div className="home-badge">
              <span className="badge-icon"></span>
              <span>Mantenimiento Predictivo · Sector Construcción Bogotá</span>
            </div>
            
            <h1 className="home-title">
              Deja de reparar tu maquinaria <span className="highlight">a ciegas</span>
            </h1>
            
            <p className="home-hero-desc">
              Sensores IoT y analítica predictiva que avisan <strong>antes de la falla</strong>, 
              no después. Diseñado para empresas que operan maquinaria pesada en Bogotá.
            </p>
            
            <div className="home-hero-botones">
              <a href="#planes" className="home-btn-primario" onClick={(e) => handleNavClick(e, 'planes')}>
                Ver Planes de Suscripción
                <FontAwesomeIcon icon={faArrowRight} className="btn-icon" />
              </a>
              <a href="#servicios" className="home-btn-secundario" onClick={(e) => handleNavClick(e, 'servicios')}>
                Ver servicios
              </a>
            </div>
          </div>
          
          <div className="home-hero-imagen">
            <div className="imagen-wrapper">
              <img src="/imagen/prin.png" alt="Monitoreo industrial INDUSYNC CONNECT" />
              <div className="imagen-overlay"></div>
            </div>
            
            <div className="floating-card card-1">
              <FontAwesomeIcon icon={faChartLine} className="float-icon" />
              <div>
                <span className="float-value">99.9%</span>
                <span className="float-label">Uptime</span>
              </div>
            </div>
            
            <div className="floating-card card-2">
              <FontAwesomeIcon icon={faBell} className="float-icon alert" />
              <div>
                <span className="float-value">Alertas</span>
                <span className="float-label">Tiempo real</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== NOSOTROS (CON FONDO PNG) ===== */}
      <section id="nosotros" className="home-seccion home-nosotros">
        <div className="home-seccion-head">
          <p className="home-eyebrow">QUIÉNES SOMOS</p>
          <h2>SOLUCIONES INDUSYNC S.A.S.</h2>
          <p className="seccion-subtitulo">
            Transformamos el mantenimiento industrial con tecnología de punta
          </p>
        </div>
        
        <div className="nosotros-content">
          <div className="nosotros-texto-wrapper">
            <div className="nosotros-intro">
              <p className="home-nosotros-texto">
                Somos una empresa <strong>bogotana líder en monitoreo predictivo</strong> que revoluciona 
                la forma en que las empresas gestionan su maquinaria industrial. Mediante 
                <strong> sensores IoT de última generación</strong> y análisis de datos en tiempo real, 
                convertimos el mantenimiento reactivo en una ventaja competitiva.
              </p>
              <p className="home-nosotros-texto">
                Ayudamos a compañías de construcción, minería y manufactura a 
                <strong> anticipar fallas hasta 72 horas antes</strong>, eliminando tiempos muertos 
                no planificados y reduciendo costos de reparación en hasta un 40%.
              </p>
            </div>
            
            <div className="nosotros-valores">
              <div className="valor-card">
                <div className="valor-icono">🎯</div>
                <div className="valor-content">
                  <h4>Misión</h4>
                  <p>
                    Digitalizar el mantenimiento industrial en Colombia mediante 
                    <strong> soluciones IoT accesibles y confiables</strong>, empoderando a las 
                    empresas con datos en tiempo real que les permitan tomar decisiones 
                    proactivas y maximizar la vida útil de sus activos.
                  </p>
                </div>
              </div>
              
              <div className="valor-card">
                <div className="valor-icono"></div>
                <div className="valor-content">
                  <h4>Visión</h4>
                  <p>
                    Para 2028, seremos la <strong>plataforma líder en Latinoamérica</strong> de 
                    monitoreo predictivo para maquinaria pesada, reconocidos por nuestra 
                    innovación tecnológica y compromiso con la transformación digital del sector.
                  </p>
                </div>
              </div>
            </div>

            {/* Stats adicionales */}
            <div className="nosotros-stats">
              <div className="stat-box">
                <div className="stat-number">99.5%</div>
                <div className="stat-label">Uptime Garantizado</div>
              </div>
              <div className="stat-box">
                <div className="stat-number">+150</div>
                <div className="stat-label">Máquinas Monitoreadas</div>
              </div>
              <div className="stat-box">
                <div className="stat-number">24/7</div>
                <div className="stat-label">Soporte Técnico</div>
              </div>
            </div>
          </div>
          
          <div className="nosotros-imagen">
            <img src="/imagen/nosotros.jpg" alt="Equipo INDUSYNC trabajando" onError={(e) => e.target.style.display = 'none'} />
            <div className="nosotros-imagen-overlay">
              <div className="overlay-content">
                <span className="overlay-icon">🔧</span>
                <span className="overlay-text">Expertos en IoT Industrial</span>
              </div>
            </div>
          </div>
        </div>
        
        {/* Fondo decorativo PNG */}
        <div className="nosotros-bg-decoration">
          <img src="/imagen/fondo-nosotros.png" alt="" aria-hidden="true" />
        </div>
      </section>

      {/* ===== SERVICIOS ===== */}
      <section id="servicios" className="home-seccion home-servicios">
        <div className="home-seccion-head">
          <p className="home-eyebrow">Lo que ofrecemos</p>
          <h2>Nuestros Servicios</h2>
          <p className="seccion-subtitulo">
            Soluciones completas para el mantenimiento predictivo de tu flota
          </p>
        </div>
        
        <div className="servicios-centro-layout">
          {/* Columna Izquierda */}
          <div className="servicios-columna izquierda">
            <div className="servicio-item">
              <div className="servicio-icono-circular">
                <FontAwesomeIcon icon={faCogs} />
              </div>
              <div className="servicio-info">
                <h3>Instalación de sensores IoT</h3>
                <p>Kit de presión, temperatura y vibración instalado en su maquinaria en 2-3 horas.</p>
                <ul className="servicio-features">
                  <li><FontAwesomeIcon icon={faCheck} /> Sensores industriales certificados</li>
                  <li><FontAwesomeIcon icon={faCheck} /> Instalación sin interferir operación</li>
                </ul>
              </div>
            </div>

            <div className="servicio-item">
              <div className="servicio-icono-circular">
                <FontAwesomeIcon icon={faBell} />
              </div>
              <div className="servicio-info">
                <h3>Alertas predictivas</h3>
                <p>Notificaciones por WhatsApp y correo antes de que la falla ocurra.</p>
                <ul className="servicio-features">
                  <li><FontAwesomeIcon icon={faCheck} /> Alertas multi-canal</li>
                  <li><FontAwesomeIcon icon={faCheck} /> Umbrales personalizables</li>
                </ul>
              </div>
            </div>

            <div className="servicio-item">
              <div className="servicio-icono-circular">
                <FontAwesomeIcon icon={faMobileAlt} />
              </div>
              <div className="servicio-info">
                <h3>Monitoreo 24/7</h3>
                <p>Accede a los datos de tu flota desde cualquier dispositivo, en cualquier momento.</p>
                <ul className="servicio-features">
                  <li><FontAwesomeIcon icon={faCheck} /> Dashboard web y móvil</li>
                  <li><FontAwesomeIcon icon={faCheck} /> Acceso remoto seguro</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Imagen Central - Máquina */}
          <div className="servicios-imagen-central">
            <div className="imagen-maquina-wrapper">
              <img src="/imagen/maquina.png" alt="Maquinaria con sensores IoT" />
              <div className="maquina-overlay"></div>
            </div>
            <div className="servicios-badge-central">
              <FontAwesomeIcon icon={faIndustry} />
              <span>Conéctate</span>
            </div>
          </div>

          {/* Columna Derecha */}
          <div className="servicios-columna derecha">
            <div className="servicio-item">
              <div className="servicio-icono-circular">
                <FontAwesomeIcon icon={faChartLine} />
              </div>
              <div className="servicio-info">
                <h3>Monitoreo en tiempo real</h3>
                <p>Dashboard con estado de flota, MTBF y MTTR actualizado al segundo.</p>
                <ul className="servicio-features">
                  <li><FontAwesomeIcon icon={faCheck} /> Reportes automáticos</li>
                  <li><FontAwesomeIcon icon={faCheck} /> Análisis de tendencias</li>
                </ul>
              </div>
            </div>

            <div className="servicio-item">
              <div className="servicio-icono-circular">
                <FontAwesomeIcon icon={faTools} />
              </div>
              <div className="servicio-info">
                <h3>Mantenimiento y soporte</h3>
                <p>Gestión de órdenes de trabajo y visitas técnicas en campo.</p>
                <ul className="servicio-features">
                  <li><FontAwesomeIcon icon={faCheck} /> Soporte técnico especializado</li>
                  <li><FontAwesomeIcon icon={faCheck} /> Mantenimiento preventivo</li>
                </ul>
              </div>
            </div>

            <div className="servicio-item">
              <div className="servicio-icono-circular">
                <FontAwesomeIcon icon={faShieldAlt} />
              </div>
              <div className="servicio-info">
                <h3>Prevención Garantizada</h3>
                <p>Anticipa fallas hasta 72 horas antes de que ocurran con nuestra IA predictiva.</p>
                <ul className="servicio-features">
                  <li><FontAwesomeIcon icon={faCheck} /> IA predictiva avanzada</li>
                  <li><FontAwesomeIcon icon={faCheck} /> Reducción de costos</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== BENEFICIOS CON CARRUSEL ===== */}
      <section id="beneficios" className="home-seccion home-beneficios">
        <div className="home-seccion-head">
          <p className="home-eyebrow">¿Por qué elegirnos?</p>
          <h2>Ventajas Competitivas</h2>
          <p className="seccion-subtitulo">
            Tecnología de punta para mantener tu operación siempre activa
          </p>
        </div>
        
        <div 
          className="beneficios-carousel-container"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <div className="beneficios-carousel">
            <div 
              className="beneficios-carousel-track" 
              style={{ transform: `translateX(-${currentSlide * 33.333}%)` }}
            >
              {/* Slide 1 */}
              <div className="beneficio-slide">
                <div className="beneficio-card-carousel">
                  <div className="beneficio-imagen-wrapper">
                    <img src="/imagen/beneficio1.jpg" alt="Monitoreo 24/7" />
                    <div className="beneficio-overlay"></div>
                  </div>
                  <div className="beneficio-content">
                    <div className="beneficio-icono-carrusel">
                      <FontAwesomeIcon icon={faMobileAlt} />
                    </div>
                    <h3>Monitoreo 24/7</h3>
                    <p>Accede a los datos de tu flota desde cualquier dispositivo, en cualquier momento.</p>
                  </div>
                </div>
              </div>

              {/* Slide 2 */}
              <div className="beneficio-slide">
                <div className="beneficio-card-carousel">
                  <div className="beneficio-imagen-wrapper">
                    <img src="/imagen/beneficio2.jpg" alt="Prevención Garantizada" />
                    <div className="beneficio-overlay"></div>
                  </div>
                  <div className="beneficio-content">
                    <div className="beneficio-icono-carrusel">
                      <FontAwesomeIcon icon={faShieldAlt} />
                    </div>
                    <h3>Prevención Garantizada</h3>
                    <p>Anticipa fallas hasta 72 horas antes de que ocurran con nuestra IA predictiva.</p>
                  </div>
                </div>
              </div>

              {/* Slide 3 */}
              <div className="beneficio-slide">
                <div className="beneficio-card-carousel">
                  <div className="beneficio-imagen-wrapper">
                    <img src="/imagen/beneficio3.jpg" alt="Especialistas en Maquinaria Pesada" />
                    <div className="beneficio-overlay"></div>
                  </div>
                  <div className="beneficio-content">
                    <div className="beneficio-icono-carrusel">
                      <FontAwesomeIcon icon={faIndustry} />
                    </div>
                    <h3>Especialistas en Maquinaria Pesada</h3>
                    <p>Expertos en bombas de concreto, grúas, excavadoras y más.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Botones de navegación */}
          <button className="carousel-btn prev" onClick={handlePrevSlide} aria-label="Anterior">
            <FontAwesomeIcon icon={faChevronLeft} />
          </button>
          <button className="carousel-btn next" onClick={handleNextSlide} aria-label="Siguiente">
            <FontAwesomeIcon icon={faChevronRight} />
          </button>

          {/* Indicadores/dots */}
          <div className="carousel-dots">
            {[0, 1, 2].map((index) => (
              <button
                key={index}
                className={`dot ${currentSlide === index ? 'active' : ''}`}
                onClick={() => goToSlide(index)}
                aria-label={`Ir a slide ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ===== PLANES DE SUSCRIPCIÓN ===== */}
      <section id="planes" className="home-seccion home-planes">
        <div className="home-seccion-head">
          <p className="home-eyebrow">Planes y Precios</p>
          <h2>Elige el Plan Perfecto para tu Empresa</h2>
          <p className="seccion-subtitulo">
            Soluciones escalables adaptadas al tamaño de tu operación
          </p>
        </div>
        
        <div className="planes-grid">
          <div className="plan-card">
            <div className="plan-header">
              <h3>Básico</h3>
              <p className="plan-desc">Ideal para pequeñas operaciones</p>
              <div className="plan-price">
                <span className="price">$600.000</span>
                <span className="period">/mes</span>
              </div>
            </div>
            <ul className="plan-features">
              <li><FontAwesomeIcon icon={faCheck} /> Hasta 3 Máquinas</li>
              <li><FontAwesomeIcon icon={faCheck} /> Sensores básicos (Temp/Presión)</li>
              <li><FontAwesomeIcon icon={faCheck} /> Dashboard web</li>
              <li><FontAwesomeIcon icon={faCheck} /> Alertas por email</li>
              <li><FontAwesomeIcon icon={faCheck} /> Reportes mensuales</li>
              <li><FontAwesomeIcon icon={faCheck} /> Soporte técnico</li>
            </ul>
            <Link to="/suscripciones?plan=basico" className="plan-btn">
              Suscribirse Ahora
            </Link>
          </div>

          <div className="plan-card featured">
            <div className="plan-badge">
              <FontAwesomeIcon icon={faStar} /> Más Popular
            </div>
            <div className="plan-header">
              <h3>Profesional</h3>
              <p className="plan-desc">Para operaciones medianas</p>
              <div className="plan-price">
                <span className="price">$1.300.000</span>
                <span className="period">/mes</span>
              </div>
            </div>
            <ul className="plan-features">
              <li><FontAwesomeIcon icon={faCheck} /> Hasta 8 Máquinas</li>
              <li><FontAwesomeIcon icon={faCheck} /> Sensores completos + Vibración</li>
              <li><FontAwesomeIcon icon={faCheck} /> Dashboard web y móvil</li>
              <li><FontAwesomeIcon icon={faCheck} /> Alertas WhatsApp + Email</li>
              <li><FontAwesomeIcon icon={faCheck} /> Reportes semanales</li>
              <li><FontAwesomeIcon icon={faCheck} /> Soporte prioritario 24/7</li>
              <li><FontAwesomeIcon icon={faCheck} /> Análisis predictivo IA</li>
            </ul>
            <Link to="/suscripciones?plan=empresarial" className="plan-btn">
              Suscribirse Ahora
            </Link>
          </div>

          <div className="plan-card">
            <div className="plan-header">
              <h3>Corporativo</h3>
              <p className="plan-desc">Grandes flotas industriales</p>
              <div className="plan-price">
                <span className="price">$2.200.000</span>
                <span className="period">/mes</span>
              </div>
            </div>
            <ul className="plan-features">
              <li><FontAwesomeIcon icon={faCheck} /> Hasta 14 Máquinas</li>
              <li><FontAwesomeIcon icon={faCheck} /> Sensores premium IoT</li>
              <li><FontAwesomeIcon icon={faCheck} /> Dashboard personalizado</li>
              <li><FontAwesomeIcon icon={faCheck} /> Alertas multi-canal</li>
              <li><FontAwesomeIcon icon={faCheck} /> Reportes en tiempo real</li>
              <li><FontAwesomeIcon icon={faCheck} /> Gerente de cuenta dedicado</li>
              <li><FontAwesomeIcon icon={faCheck} /> API de integración</li>
              <li><FontAwesomeIcon icon={faCheck} /> Capacitación incluida</li>
            </ul>
            <Link to="/suscripciones?plan=corporativo" className="plan-btn">
              Suscribirse Ahora
            </Link>
          </div>
        </div>
      </section>

      {/* ===== UBICACIÓN ===== */}
      <section id="ubicacion" className="home-seccion home-ubicacion">
        <div className="home-seccion-head">
          <p className="home-eyebrow">Dónde estamos</p>
          <h2>Ubicación y Contacto</h2>
        </div>
        
        <div className="ubicacion-wrapper">
          <div className="ubicacion-info">
            <div className="ubicacion-item">
              <div className="ubicacion-icono">
                <FontAwesomeIcon icon={faMapMarkerAlt} />
              </div>
              <div className="ubicacion-texto">
                <h4>Dirección</h4>
                <p>Puente Aranda, Bogotá, Colombia</p>
              </div>
            </div>
            
            <div className="ubicacion-item">
              <div className="ubicacion-icono">
                <FontAwesomeIcon icon={faPhone} />
              </div>
              <div className="ubicacion-texto">
                <h4>Teléfono</h4>
                <p>+57 350 625 0158</p>
              </div>
            </div>
            
            <div className="ubicacion-item">
              <div className="ubicacion-icono">
                <FontAwesomeIcon icon={faEnvelope} />
              </div>
              <div className="ubicacion-texto">
                <h4>Correo</h4>
                <p>contacto@indusync.com.co</p>
              </div>
            </div>
            
            <a href="https://wa.me/573506250158" target="_blank" rel="noreferrer" className="home-btn-whatsapp">
              <span className="whatsapp-icon">💬</span>
              Escribir por WhatsApp
            </a>
          </div>
          
          <div className="ubicacion-mapa">
            <iframe
              title="Ubicación INDUSYNC CONNECT"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3976.1234567890123!2d-74.12345678901234!3d4.123456789012345!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8e3f9a1234567890%3A0x1234567890abcdef!2sPuente%20Aranda%2C%20Bogot%C3%A1!5e0!3m2!1ses!2sco!4v1234567890123!5m2!1ses!2sco"
              loading="lazy"
              allowFullScreen
            />
          </div>
        </div>
      </section>

      {/* ===== CTA FINAL CON REDES SOCIALES ===== */}
      <section className="home-cta">
        <div className="cta-content">
          <h2>¿Listo para optimizar tu operación?</h2>
          <p>Síguenos en Nuestras Redes... INDUSYNC CONNECT</p>
          
          <div className="social-media-icons">
            <a href="https://facebook.com/indusync" target="_blank" rel="noopener noreferrer" className="social-icon facebook" aria-label="Facebook">
              <FontAwesomeIcon icon={faFacebook} />
            </a>
            <a href="https://instagram.com/indusync" target="_blank" rel="noopener noreferrer" className="social-icon instagram" aria-label="Instagram">
              <FontAwesomeIcon icon={faInstagram} />
            </a>
            <a href="https://twitter.com/indusync" target="_blank" rel="noopener noreferrer" className="social-icon twitter" aria-label="Twitter">
              <FontAwesomeIcon icon={faTwitter} />
            </a>
            <a href="https://linkedin.com/company/indusync" target="_blank" rel="noopener noreferrer" className="social-icon linkedin" aria-label="LinkedIn">
              <FontAwesomeIcon icon={faLinkedin} />
            </a>
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="home-footer">
        <div className="footer-content">
          <p className="footer-texto">
            SOLUCIONES INDUSYNC S.A.S. — Bogotá, Puente Aranda<br />
            Monitoreo predictivo para maquinaria industrial
          </p>
          <div className="footer-links">
            <Link to="/login">Ingresar a la plataforma</Link>
            <a href="#servicios" onClick={(e) => handleNavClick(e, 'servicios')}>Servicios</a>
            <a href="#nosotros" onClick={(e) => handleNavClick(e, 'nosotros')}>Nosotros</a>
          </div>
          <p className="footer-copy">
            © {new Date().getFullYear()} INDUSYNC CONNECT
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Home;