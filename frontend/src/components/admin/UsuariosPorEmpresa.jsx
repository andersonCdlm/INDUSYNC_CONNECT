/* ============================================================
  UsuariosPorEmpresa.jsx : Gestionar usuarios
  INDUSYNC CONNECT
  ============================================================ */

import React, { useState, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUsers,
  faSearch,
  faUser,
  faCrown,
  faBriefcase,
  faWrench,
  faEye,
  faCheckCircle,
  faTimesCircle,
  faSave,
  faTimes,
  faEdit,
  faBuilding,
  faEnvelope,
  faIdBadge,
  faPowerOff,
  faSpinner
} from '@fortawesome/free-solid-svg-icons';
import { updateUsuario } from '../../services/adminApi';
import './UsuariosPorEmpresa.css';

const UsuariosPorEmpresa = ({ usuarios }) => {
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [editandoId, setEditandoId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [guardando, setGuardando] = useState(false);

  console.log('Usuarios recibidos:', usuarios);

  // Agrupar usuarios por empresa
  const usuariosPorEmpresa = useMemo(() => {
    if (!usuarios || !Array.isArray(usuarios)) return [];

    const agrupados = {};
    usuarios.forEach(u => {
      const emp = u.empresa || 'SIN EMPRESA';
      if (!agrupados[emp]) {
        agrupados[emp] = {
          id_empresa: u.id_empresa,
          nombre_empresa: emp,
          usuarios: []
        };
      }
      agrupados[emp].usuarios.push({
        id_usuario: u.id_usuario,
        nombre_usuario: u.nombre_usuario,
        email: u.email,
        nombre_rol: u.nombre_rol,
        activo: u.activo
      });
    });
    
    return Object.values(agrupados);
  }, [usuarios]);

  // Filtrar usuarios
  const empresasFiltradas = useMemo(() => {
    return usuariosPorEmpresa.map(empresa => {
      const usuariosFiltrados = (empresa.usuarios || []).filter(usuario => {
        const coincideBusqueda = 
          usuario.nombre_usuario?.toLowerCase().includes(busqueda.toLowerCase()) ||
          usuario.email?.toLowerCase().includes(busqueda.toLowerCase()) ||
          usuario.nombre_rol?.toLowerCase().includes(busqueda.toLowerCase());
        
        const coincideEstado = 
          filtroEstado === 'TODOS' || 
          (filtroEstado === 'ACTIVO' && usuario.activo) ||
          (filtroEstado === 'DESACTIVADO' && !usuario.activo);
        
        return coincideBusqueda && coincideEstado;
      });

      return { ...empresa, usuarios: usuariosFiltrados };
    }).filter(empresa => empresa.usuarios.length > 0);
  }, [usuariosPorEmpresa, busqueda, filtroEstado]);

  // Calcular estadísticas
  const totalUsuarios = usuarios?.length || 0;
  const activos = usuarios?.filter(u => u.activo).length || 0;
  const desactivados = totalUsuarios - activos;

  // Obtener ícono de rol
  const getRolIcon = (rol) => {
    switch(rol?.toLowerCase()) {
      case 'admin_indusync': return faCrown;
      case 'admin_empresa': return faBriefcase;
      case 'tecnico': return faWrench;
      case 'cliente_lectura': return faEye;
      default: return faUser;
    }
  };

  const iniciarEdicion = (usuario) => {
    setEditandoId(usuario.id_usuario);
    setEditForm({
      nombre_usuario: usuario.nombre_usuario || '',
      email: usuario.email || ''
    });
  };

  const cancelarEdicion = () => {
    setEditandoId(null);
    setEditForm({});
  };

  const guardarEdicion = async (idUsuario) => {
    setGuardando(true);
    try {
      await updateUsuario(idUsuario, {
        nombre_usuario: editForm.nombre_usuario,
        email: editForm.email
      });
      alert('Usuario actualizado correctamente');
      cancelarEdicion();
      window.location.reload();
    } catch (err) {
      console.error('Error guardando:', err);
      alert('No se pudo guardar el cambio');
    } finally {
      setGuardando(false);
    }
  };

  const alternarActivo = async (usuario) => {
    const confirmacion = window.confirm(
      `¿${usuario.activo ? 'Desactivar' : 'Activar'} al usuario "${usuario.nombre_usuario}"?`
    );
    if (!confirmacion) return;

    try {
      await updateUsuario(usuario.id_usuario, {
        activo: !usuario.activo
      });
      alert(usuario.activo ? 'Usuario desactivado' : 'Usuario activado');
      window.location.reload();
    } catch (err) {
      console.error('Error:', err);
      alert('No se pudo cambiar el estado');
    }
  };

  if (!usuarios) {
    return (
      <section className="usuarios-container card">
        <div className="loading">Cargando usuarios...</div>
      </section>
    );
  }

  return (
    <section className="usuarios-container card">
      <div className="usuarios-header">
        <div className="usuarios-title">
          <h2>
            <FontAwesomeIcon icon={faUsers} className="icon-title" />
            Usuarios por Empresa
          </h2>
          <span className="badge-total">{totalUsuarios} usuarios</span>
        </div>
        
        <div className="usuarios-filtros">
          <div className="buscador-wrapper">
            <FontAwesomeIcon icon={faSearch} className="icon-buscador" />
            <input
              type="text"
              placeholder="Buscar por nombre, email o rol..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="buscador-input"
            />
          </div>
          
          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="filtro-select"
          >
            <option value="TODOS">Todos los estados</option>
            <option value="ACTIVO">Activos</option>
            <option value="DESACTIVADO">Desactivados</option>
          </select>
        </div>
      </div>

      {empresasFiltradas.length === 0 ? (
        <div className="sin-resultados">
          <FontAwesomeIcon icon={faUsers} className="sin-resultados-icon" size="2x" />
          <p>No se encontraron usuarios con los filtros aplicados</p>
        </div>
      ) : (
        empresasFiltradas.map((empresa) => {
          const usuariosActivos = empresa.usuarios.filter(u => u.activo).length;
          
          return (
            <div key={empresa.id_empresa || empresa.nombre_empresa} className="empresa-grupo">
              <div className="empresa-header">
                <h3 className="empresa-titulo">
                  <FontAwesomeIcon icon={faBuilding} className="icon-empresa" />
                  {empresa.nombre_empresa}
                </h3>
                <span className="empresa-badge">
                  {usuariosActivos}/{empresa.usuarios.length} activos
                </span>
              </div>
              
              <div className="tabla-responsive">
                <table className="usuarios-tabla">
                  <thead>
                    <tr>
                      <th><FontAwesomeIcon icon={faUser} size="sm" /> Nombre</th>
                      <th><FontAwesomeIcon icon={faEnvelope} size="sm" /> Email</th>
                      <th><FontAwesomeIcon icon={faIdBadge} size="sm" /> Rol</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(empresa.usuarios || []).map((usuario) => (
                      <tr key={usuario.id_usuario} className={!usuario.activo ? 'inactivo' : ''}>
                        <td>
                          {editandoId === usuario.id_usuario ? (
                            <input
                              type="text"
                              value={editForm.nombre_usuario}
                              onChange={(e) => setEditForm({...editForm, nombre_usuario: e.target.value})}
                              className="form-input"
                            />
                          ) : (
                            <div className="usuario-nombre">
                              <span className="nombre">{usuario.nombre_usuario || '—'}</span>
                              <span className="usuario-id">ID: {usuario.id_usuario}</span>
                            </div>
                          )}
                        </td>
                        
                        <td>
                          {editandoId === usuario.id_usuario ? (
                            <input
                              type="email"
                              value={editForm.email}
                              onChange={(e) => setEditForm({...editForm, email: e.target.value})}
                              className="form-input"
                            />
                          ) : (
                            <span className="email">{usuario.email || '—'}</span>
                          )}
                        </td>
                        
                        <td>
                          <span className={`badge-rol ${usuario.nombre_rol?.toLowerCase().replace(/\s/g, '_')}`}>
                            <FontAwesomeIcon icon={getRolIcon(usuario.nombre_rol)} className="icon-rol" />
                            {' '}{usuario.nombre_rol || '—'}
                          </span>
                        </td>
                        
                        <td>
                          <button
                            type="button"
                            className={`pill ${usuario.activo ? 'activo' : 'inactivo'}`}
                            onClick={() => alternarActivo(usuario)}
                            title={usuario.activo ? 'Clic para desactivar' : 'Clic para activar'}
                          >
                            <FontAwesomeIcon 
                              icon={usuario.activo ? faCheckCircle : faTimesCircle} 
                              className="pill-icon"
                            />
                            {' '}{usuario.activo ? 'ACTIVO' : 'DESACTIVADO'}
                          </button>
                        </td>
                        
                        <td>
                          {editandoId === usuario.id_usuario ? (
                            <div className="action-buttons">
                              <button
                                type="button"
                                className="btn-guardar"
                                onClick={() => guardarEdicion(usuario.id_usuario)}
                                disabled={guardando}
                              >
                                <FontAwesomeIcon icon={guardando ? faSpinner : faSave} spin={guardando} />
                                {' '}Guardar
                              </button>
                              <button
                                type="button"
                                className="btn-cancelar"
                                onClick={cancelarEdicion}
                                disabled={guardando}
                              >
                                <FontAwesomeIcon icon={faTimes} /> Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="action-buttons">
                              <button
                                type="button"
                                className="btn-editar"
                                onClick={() => iniciarEdicion(usuario)}
                                title="Editar usuario"
                              >
                                <FontAwesomeIcon icon={faEdit} /> Editar
                              </button>
                              <button
                                type="button"
                                className="btn-activar"
                                onClick={() => alternarActivo(usuario)}
                                title={usuario.activo ? 'Desactivar' : 'Activar'}
                              >
                                <FontAwesomeIcon icon={faPowerOff} />
                                {' '}{usuario.activo ? 'Desactivar' : 'Activar'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })
      )}

      {/* Resumen estadístico */}
      <div className="usuarios-resumen">
        <div className="resumen-item">
          <span className="resumen-label">
            <FontAwesomeIcon icon={faUsers} /> Total Usuarios:
          </span>
          <span className="resumen-valor">{totalUsuarios}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">
            <FontAwesomeIcon icon={faCheckCircle} className="icon-activo" /> Activos:
          </span>
          <span className="resumen-valor activo">{activos}</span>
        </div>
        <div className="resumen-item">
          <span className="resumen-label">
            <FontAwesomeIcon icon={faTimesCircle} className="icon-inactivo" /> Desactivados:
          </span>
          <span className="resumen-valor inactivo">{desactivados}</span>
        </div>
      </div>
    </section>
  );
};

export default UsuariosPorEmpresa;