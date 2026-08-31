// src/utils/formatters.js
// Funciones de formato reutilizadas en todo el panel de administrador.

// "hace X s/min/h/d" — se usa donde SÍ interesa el tiempo relativo (ej. Alertas)
export const timeAgo = (fechaISO) => {
  if (!fechaISO) return '—';
  const s = Math.floor((Date.now() - new Date(fechaISO).getTime()) / 1000);
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
};

// Fecha completa día/mes/año hora:minuto — se usa en "Última conexión" de Flota
export const formatFechaHora = (fechaISO) => {
  if (!fechaISO) return '—';
  const d = new Date(fechaISO);
  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const anio = d.getFullYear();
  const hora = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${anio} ${hora}:${min}`;
};

// Moneda en pesos colombianos
export const formatoCOP = (valor) =>
  valor != null ? `$${Number(valor).toLocaleString('es-CO')}` : '—';
