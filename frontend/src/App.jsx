import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// ==========================================
// IMPORTACIONES ESTÁTICAS (Carga inmediata)
// ==========================================
import Home from './pages/Home';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Dispositivos from './pages/Dispositivos'; 
import HojaDeVida from './pages/HojaDeVida';
import Layout from './components/Layout'; 

// ==========================================
// IMPORTACIONES DINÁMICAS (Lazy Loading)
// Optimiza el tamaño inicial del bundle
// ==========================================
const Inventario = lazy(() => import('./pages/Inventario'));
const NuevaMaquina = lazy(() => import('./pages/NuevaMaquina'));
const Usuarios = lazy(() => import('./pages/Usuarios'));
const Umbrales = lazy(() => import('./pages/Umbrales'));
const Alertas = lazy(() => import('./pages/Alertas'));  
const Analytics = lazy(() => import('./pages/Analytics')); 
const SuscripcionesAdmin = lazy(() => import('./pages/SuscripcionesAdmin'));
const SuperadminDashboard = lazy(() => import('./pages/SuperadminDashboard'));

// ==========================================
// CONTEXTOS Y PROTECCIÓN
// ==========================================
import ProtectedRoute from './ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import './App.css';

// Componente de carga para las rutas dinámicas
const LoadingFallback = () => (
  <div className="cargando" style={{ textAlign: 'center', padding: '50px' }}>
    <div className="spinner"></div>
    <p>Cargando módulo...</p>
  </div>
);

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* ========================================== */}
          {/* A. RUTAS PÚBLICAS (Sin Sidebar ni Header)  */}
          {/* ========================================== */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />

          {/* ========================================== */}
          {/* B. RUTAS PROTEGIDAS (Con Sidebar y Header) */}
          {/* ========================================== */}
          <Route 
            element={
              <ProtectedRoute>
                <Layout /> 
              </ProtectedRoute>
            }
          >
            {/* Vistas Principales */}
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/dispositivos" element={<Dispositivos />} /> 
            <Route path="/maquinas/:id" element={<HojaDeVida />} />
            
            {/* Gestión de Activos */}
            <Route path="/inventario" element={<Suspense fallback={<LoadingFallback />}><Inventario /></Suspense>} />
            <Route path="/nueva-maquina" element={<Suspense fallback={<LoadingFallback />}><NuevaMaquina /></Suspense>} />
            
            {/* Administración de la Empresa (Admin Empresa) */}
            <Route path="/usuarios" element={<Suspense fallback={<LoadingFallback />}><Usuarios /></Suspense>} />
            <Route path="/umbrales" element={<Suspense fallback={<LoadingFallback />}><Umbrales /></Suspense>} />
            
            {/* Vistas adicionales del menú lateral */}
            <Route path="/alertas" element={<Suspense fallback={<LoadingFallback />}><Alertas /></Suspense>} />
            <Route path="/analytics" element={<Suspense fallback={<LoadingFallback />}><Analytics /></Suspense>} />
            
            {/* Administración de la Plataforma (Super Admin) */}
            <Route path="/suscripciones-admin" element={<Suspense fallback={<LoadingFallback />}><SuscripcionesAdmin /></Suspense>} />
            <Route path="/super-admin" element={<Suspense fallback={<LoadingFallback />}><SuperadminDashboard /></Suspense>} />
          </Route>

          {/* ========================================== */}
          {/* C. RUTA 404 (Redirección a Home)          */}
          {/* ========================================== */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;