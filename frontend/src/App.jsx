import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Importaciones estáticas (componentes que ya existen y funcionan)
import Home from './pages/Home';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import HojaDeVida from './pages/HojaDeVida';

// Importaciones dinámicas (lazy loading)
const Inventario = lazy(() => import('./pages/Inventario'));
const NuevaMaquina = lazy(() => import('./pages/NuevaMaquina'));
const SuscripcionesAdmin = lazy(() => import('./pages/SuscripcionesAdmin'));
const Umbrales = lazy(() => import('./pages/Umbrales'));
const Usuarios = lazy(() => import('./pages/Usuarios'));
const SuperadminDashboard = lazy(() => import('./pages/SuperadminDashboard'));

import ProtectedRoute from './ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import './App.css';

// Componente de carga
const LoadingFallback = () => (
  <div className="cargando" style={{ textAlign: 'center', padding: '50px' }}>
    <p>Cargando módulo...</p>
  </div>
);

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* ===== RUTAS PÚBLICAS ===== */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />

          {/* ===== RUTAS PROTEGIDAS ===== */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/maquinas/:id"
            element={
              <ProtectedRoute>
                <HojaDeVida />
              </ProtectedRoute>
            }
          />

          <Route
            path="/inventario"
            element={
              <ProtectedRoute>
                <Suspense fallback={<LoadingFallback />}>
                  <Inventario />
                </Suspense>
              </ProtectedRoute>
            }
          />

          <Route
            path="/nueva-maquina"
            element={
              <ProtectedRoute>
                <Suspense fallback={<LoadingFallback />}>
                  <NuevaMaquina />
                </Suspense>
              </ProtectedRoute>
            }
          />

          <Route
            path="/suscripciones-admin"
            element={
              <ProtectedRoute>
                <Suspense fallback={<LoadingFallback />}>
                  <SuscripcionesAdmin />
                </Suspense>
              </ProtectedRoute>
            }
          />

          <Route
            path="/umbrales"
            element={
              <ProtectedRoute>
                <Suspense fallback={<LoadingFallback />}>
                  <Umbrales />
                </Suspense>
              </ProtectedRoute>
            }
          />

          <Route
            path="/usuarios"
            element={
              <ProtectedRoute>
                <Suspense fallback={<LoadingFallback />}>
                  <Usuarios />
                </Suspense>
              </ProtectedRoute>
            }
          />

          <Route
            path="/super-admin"
            element={
              <ProtectedRoute>
                <Suspense fallback={<LoadingFallback />}>
                  <SuperadminDashboard />
                </Suspense>
              </ProtectedRoute>
            }
          />

          {/* ===== RUTA 404 ===== */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;