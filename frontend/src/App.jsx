import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import HojaDeVida from './pages/HojaDeVida';
import ProtectedRoute from './ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Página pública: landing con Nosotros / Servicios / Ubicación */}
          <Route path="/" element={<Home />} />

          <Route path="/login" element={<Login />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          {/* ← Ruta HERMANA: cada una con su propio ProtectedRoute */}
          <Route
            path="/maquinas/:id"
            element={
              <ProtectedRoute>
                <HojaDeVida />
              </ProtectedRoute>
            }
          />

          {/* Cualquier ruta desconocida vuelve al home público, no al dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;