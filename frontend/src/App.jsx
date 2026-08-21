import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Importaciones estáticas (componentes que ya existen y funcionan)
import Home from './pages/Home';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import HojaDeVida from './pages/HojaDeVida';

// Importaciones dinámicas (lazy loading) - AHORA SIN EL CATCH CON HTML
// Simplemente importa el archivo real. Si el archivo está bien hecho, cargará solo.
const Inventario = lazy(() => import('./pages/Inventario'));
const NuevaMaquina = lazy(() => import('./pages/NuevaMaquina'));
const SuscripcionesAdmin = lazy(() => import('./pages/SuscripcionesAdmin'));
const Umbrales = lazy(() => import('./pages/Umbrales'));
const Usuarios = lazy(() => import('./pages/Usuarios'));

import ProtectedRoute from './ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import './App.css';

// Componente de carga (Sigue siendo útil mientras descarga el .js)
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

          {/* Las siguientes rutas ya usan el componente real de tu carpeta pages */}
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

          {/* ===== RUTA 404 ===== */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;