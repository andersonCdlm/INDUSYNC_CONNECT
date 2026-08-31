// src/services/adminApi.js
// Toda la comunicación con el backend_manage para el panel de administrador
// vive aquí. Sigue el mismo patrón que authService.js (axios + AuthService).

import axios from 'axios';
import AuthService from './authService';

export const API_MANAGE = 'http://localhost:3000';
export const API_ANALYTICS = 'http://localhost:8000';

const authHeaders = () => ({
  Authorization: `Bearer ${AuthService.getToken()}`,
});

// GET /api/admin/overview → empresas, MRR, facturación en riesgo,
// flota global, máquinas mudas, alertas críticas y usuarios por empresa.
export const fetchOverview = async () => {
  const response = await axios.get(`${API_MANAGE}/api/admin/overview`, {
    headers: authHeaders(),
  });
  return response.data.data;
};

// PATCH /api/admin/empresas/:id → editar plan/precio y/o estado de suscripción.
// AJUSTA esta ruta si tu backend_manage usa otro path.
export const updateEmpresa = async (idEmpresa, cambios) => {
  const response = await axios.patch(
    `${API_MANAGE}/api/admin/empresas/${idEmpresa}`,
    cambios,
    { headers: authHeaders() }
  );
  return response.data;
};

// PATCH /api/admin/usuarios/:id → editar nombre/rol y/o activar-desactivar usuario.
export const updateUsuario = async (idUsuario, cambios) => {
  const response = await axios.patch(
    `${API_MANAGE}/api/admin/usuarios/${idUsuario}`,
    cambios,
    { headers: authHeaders() }
  );
  return response.data;
};

// PATCH /api/admin/dispositivos/:id → editar nombre/ubicación y/o cambiar estado del dispositivo.
export const updateDispositivo = async (idDispositivo, cambios) => {
  const response = await axios.patch(
    `${API_MANAGE}/api/admin/dispositivos/${idDispositivo}`,
    cambios,
    { headers: authHeaders() }
  );
  return response.data;
};