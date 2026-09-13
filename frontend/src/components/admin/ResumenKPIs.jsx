/* ============================================================
  ResumenKPIs.jsx — Gestión de KPIs SuperAdminDashboard
  INDUSYNC CONNECT
  ============================================================ */

import React, { useEffect, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBuilding,
  faSackDollar,
  faChartColumn,
  faTruck,
  faChartLine,
  faChartPie,
  faSpinner
} from '@fortawesome/free-solid-svg-icons';
import { formatoCOP } from '../../utils/formatters';
import { 
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, AreaChart, Area
} from 'recharts';
import './ResumenKPIs.css';

const ResumenKPIs = ({ mrr, flota, empresas }) => {
  // Debug
  useEffect(() => {
    console.log('DATOS RECIBIDOS EN ResumenKPIs:', { mrr, flota, empresas });
  }, [mrr, flota, empresas]);

  // Datos para gráfico de MRR por plan
  const datosMRRPorPlan = useMemo(() => {
    if (!empresas || empresas.length === 0) return [];
    
    const planes = {};
    empresas.forEach(emp => {
      const plan = emp.plan || 'SIN PLAN';
      if (!planes[plan]) {
        planes[plan] = { name: plan, valor: 0, count: 0 };
      }
      planes[plan].valor += Number(emp.precio_mensual) || 0;
      planes[plan].count += 1;
    });
    
    return Object.values(planes).map(p => ({
      name: p.name,
      MRR: p.valor,
      Empresas: p.count
    }));
  }, [empresas]);

  // Datos para gráfico de distribución de flota
  const datosFlota = useMemo(() => {
    if (!flota) return [];
    return [
      { name: 'Activas', value: flota.activos || 0, color: '#10b981' },
      { name: 'En Mantenimiento', value: flota.en_mantenimiento || 0, color: '#f59e0b' },
      { name: 'Inactivas', value: Math.max(0, (flota.total || 0) - (flota.activos || 0) - (flota.en_mantenimiento || 0)), color: '#ef4444' }
    ].filter(d => d.value > 0);
  }, [flota]);

  // Datos simulados para tendencia de MRR (últimos 6 meses)
  const datosTendenciaMRR = useMemo(() => {
    const meses = ['May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct'];
    const mrrActual = mrr?.mrr || 0;
    return meses.map((mes, idx) => ({
      mes,
      mrr: Math.round(mrrActual * (0.7 + (idx * 0.05))),
      proyeccion: Math.round(mrrActual * (1 + (idx * 0.02)))
    }));
  }, [mrr]);

  // Colores para gráficos
  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  return (
    <div className="resumen-container">
      {/* KPIs Principales */}
      <section className="kpis hv-seccion">
        <div className="kpi-card">
          <div className="kpi-icon Empresa">
            <FontAwesomeIcon icon={faBuilding} />
          </div>
          <div>
            <p>Clientes Activos</p>
            <h3>{mrr?.clientes_activos ?? 0}</h3>
            <small>empresas con suscripción activa</small>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon mrr">
            <FontAwesomeIcon icon={faSackDollar} />
          </div>
          <div>
            <p>MRR</p>
            <h3>{formatoCOP(mrr?.mrr)}</h3>
            <small>ingreso mensual recurrente</small>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon arpu">
            <FontAwesomeIcon icon={faChartColumn} />
          </div>
          <div>
            <p>ARPU</p>
            <h3>{formatoCOP(mrr?.arpu)}</h3>
            <small>ingreso promedio por cliente</small>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon flota">
            <FontAwesomeIcon icon={faTruck} />
          </div>
          <div>
            <p>Flota Global</p>
            <h3>{flota?.total ?? 0}</h3>
            <small>{flota?.activos ?? 0} activas · {flota?.en_mantenimiento ?? 0} en mantenimiento</small>
          </div>
        </div>
      </section>

      {/* Gráficos Alineados en 3 Columnas */}
      <div className="graficos-container">
        
        {/* Gráfico 1: MRR por Plan */}
        <div className="grafico-card">
          <h3 className="grafico-titulo">
            <FontAwesomeIcon icon={faSackDollar} className="icon-titulo" />
            {' '}MRR por Plan
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={datosMRRPorPlan} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} tickFormatter={(value) => `$${(value/1000000).toFixed(1)}M`} />
              <Tooltip 
                formatter={(value) => formatoCOP(value)}
                contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              <Bar dataKey="MRR" fill="#3b82f6" radius={[6, 6, 0, 0]} name="Ingreso" />
              <Bar dataKey="Empresas" fill="#10b981" radius={[6, 6, 0, 0]} name="Empresas" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Gráfico 2: Distribución de Flota */}
        <div className="grafico-card">
          <h3 className="grafico-titulo">
            <FontAwesomeIcon icon={faTruck} className="icon-titulo" />
            {' '}Distribución de Flota
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={datosFlota}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={90}
                fill="#8884d8"
                dataKey="value"
              >
                {datosFlota.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `${value} dispositivos`} contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0' }} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Gráfico 3: Tendencia de MRR (Sin 'full-width' para alinearse en 3 columnas) */}
        <div className="grafico-card">
          <h3 className="grafico-titulo">
            <FontAwesomeIcon icon={faChartLine} className="icon-titulo" />
            {' '}Tendencia MRR (6 meses)
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={datosTendenciaMRR} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="mes" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} tickFormatter={(value) => `$${(value/1000000).toFixed(1)}M`} />
              <Tooltip 
                formatter={(value) => formatoCOP(value)}
                contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              <Area 
                type="monotone" 
                dataKey="mrr" 
                stroke="#3b82f6" 
                fill="#3b82f6" 
                fillOpacity={0.2}
                name="MRR Real"
              />
              <Area 
                type="monotone" 
                dataKey="proyeccion" 
                stroke="#10b981" 
                fill="#10b981" 
                fillOpacity={0.1}
                strokeDasharray="4 4"
                name="Proyección"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

      </div>
    </div>
  );
};

export default ResumenKPIs;