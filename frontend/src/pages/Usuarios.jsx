/* ============================================================
  Usuarios.jsx — Gestión de Usuarios ADMIN_EMPRESA / ADMIN_INDUSYNC
  INDUSYNC CONNECT
  ============================================================ */

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faUsers, faPlus, faUserPlus, faEnvelope, faBuilding,
  faEdit, faTrash, faTimes, faUserShield, faUserCog, faUser,
  faSearch, faFilter, faCheckCircle, faTimesCircle
} from '@fortawesome/free-solid-svg-icons';
import './Usuarios.css';

const API_MANAGE = 'http://localhost:3000';

// Componente de Paginación Reutilizable
const Pagination = ({ currentPage, totalPages, onPageChange, itemsPerPage, onItemsPerPageChange, totalItems }) => {
  const getPages = () => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start < maxVisible - 1) start = Math.max(1, end - maxVisible + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  };

  return (
    <div className="usuarios-pagination">
      <div className="usuarios-pagination-info">
        Mostrando {Math.min((currentPage - 1) * itemsPerPage + 1, totalItems)} - {Math.min(currentPage * itemsPerPage, totalItems)} de {totalItems} usuarios
      </div>
      <div className="usuarios-pagination-controls">
        <div className="usuarios-items-per-page">
          <label>Usuarios:</label>
          <select value={itemsPerPage} onChange={(e) => onItemsPerPageChange(Number(e.target.value))}>
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
          </select>
        </div>
        <div className="usuarios-pagination-buttons">
          <button className="usuarios-page-btn" onClick={() => onPageChange(1)} disabled={currentPage === 1}>«</button>
          <button className="usuarios-page-btn" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}>‹</button>
          {getPages().map(page => (
            <button key={page} className={`usuarios-page-btn ${currentPage === page ? 'active' : ''}`} onClick={() => onPageChange(page)}>{page}</button>
          ))}
          <button className="usuarios-page-btn" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages}>›</button>
          <button className="usuarios-page-btn" onClick={() => onPageChange(totalPages)} disabled={currentPage === totalPages}>»</button>
        </div>
      </div>
    </div>
  );
};

const Usuarios = () => {
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState(null);
  
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('TODOS');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [userInfo, setUserInfo] = useState(null);
  
  const [formData, setFormData] = useState({
    nombre: '',
    email: '',
    password: '',
    rol: 'OPERARIO',
    id_empresa: null
  });

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const cargarUsuarios = async () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    let user = null;
    try {
      user = userStr ? JSON.parse(userStr) : null;
    } catch (e) {
      console.error('Error parsing user:', e);
    }
    setUserInfo(user);
    
    try {
      setLoading(true);
      setError(null);
      console.log('👥 Cargando usuarios desde /api/admin/usuarios...');
      
      // Endpoint único y correcto del backend
      const response = await axios.get(`${API_MANAGE}/api/admin/usuarios`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      console.log('✅ Respuesta del backend:', response.data);
      
      let data = response.data.data || response.data;
      if (!Array.isArray(data)) {
        console.warn('⚠️ Los datos no son un array:', data);
        data = [];
      }
      
      // Normalización exacta de los campos que devuelve el backend
      const usuariosNormalizados = data.map(u => ({
        id: u.id_usuario,
        nombre: u.nombre_usuario || 'Sin nombre',
        email: u.email || 'Sin email',
        rol: u.nombre_rol || 'OPERARIO',
        activo: u.activo !== false, 
        empresa: u.empresa || 'Sin empresa'
      }));
      
      console.log('📦 Usuarios normalizados:', usuariosNormalizados);
      
      // Filtrar por empresa si es ADMIN_EMPRESA (ADMIN_INDUSYNC ve todos)
      let usuariosFiltrados = usuariosNormalizados;
      if (user?.role === 'ADMIN_EMPRESA') {
        const userEmpresaId = user.id_empresa || user.empresa_id;
        if (userEmpresaId) {
          console.log(`🏢 Filtrando por empresa: ${userEmpresaId}`);
          usuariosFiltrados = usuariosNormalizados.filter(u => {
            return String(u.id_empresa) === String(userEmpresaId);
          });
        }
      }
      
      console.log(`🎯 Total usuarios después de filtrar: ${usuariosFiltrados.length}`);
      setUsuarios(usuariosFiltrados);
    } catch (error) {
      console.error('❌ Error cargando usuarios:', error);
      
      if (error.response?.status === 401) {
        setError('Sesión expirada. Por favor, inicia sesión nuevamente.');
      } else if (error.response?.status === 403) {
        setError('No tienes permisos de administrador para ver los usuarios.');
      } else {
        setError(error.message || 'Error al cargar usuarios');
      }
      setUsuarios([]);
    } finally {
      setLoading(false);
    }
  };

  const usuariosFiltrados = useMemo(() => {
    return usuarios.filter(u => {
      const nombre = (u.nombre || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const rol = (u.rol || '').toUpperCase();
      
      const coincideBusqueda = nombre.includes(busqueda.toLowerCase()) || email.includes(busqueda.toLowerCase());
      const coincideRol = filtroRol === 'TODOS' || rol === filtroRol.toUpperCase();
      
      return coincideBusqueda && coincideRol;
    });
  }, [usuarios, busqueda, filtroRol]);

  const usuariosPaginados = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return usuariosFiltrados.slice(startIndex, startIndex + itemsPerPage);
  }, [usuariosFiltrados, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(usuariosFiltrados.length / itemsPerPage);

  useEffect(() => { 
    setCurrentPage(1); 
  }, [busqueda, filtroRol, itemsPerPage]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    
    try {
      // Intentar crear usuario en el endpoint correcto
      await axios.post(`${API_MANAGE}/api/admin/usuarios`, {
        nombre_usuario: formData.nombre,
        email: formData.email,
        password: formData.password,
        // Nota: El backend necesitaría mapear formData.rol a id_rol, 
        // o aceptar el nombre del rol y buscar el ID internamente.
        id_empresa: user.id_empresa || user.empresa_id
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setShowModal(false);
      setFormData({ nombre: '', email: '', password: '', rol: 'OPERARIO', id_empresa: null });
      cargarUsuarios();
      alert('Usuario creado correctamente');
    } catch (error) {
      console.error('❌ Error creando usuario:', error);
      alert('Error al crear el usuario: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleEliminar = async (id) => {
    if (!window.confirm('¿Está seguro de eliminar este usuario? Esta acción no se puede deshacer.')) return;
    
    const token = localStorage.getItem('token');
    try {
      await axios.delete(`${API_MANAGE}/api/admin/usuarios/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      cargarUsuarios();
      alert('Usuario eliminado correctamente');
    } catch (error) {
      console.error('❌ Error eliminando usuario:', error);
      alert('Error al eliminar el usuario: ' + (error.response?.data?.message || error.message));
    }
  };

  const getRolIcon = (rol) => {
    const r = (rol || '').toUpperCase();
    if (r.includes('ADMIN')) return faUserShield;
    if (r.includes('TECNICO')) return faUserCog;
    return faUser;
  };

  const getRolClass = (rol) => {
    const r = (rol || 'operario').toLowerCase();
    if (r.includes('admin')) return 'rol-admin';
    if (r.includes('tecni')) return 'rol-tecnico';
    return 'rol-operario';
  };

  if (loading) {
    return (
      <div className="usuarios-container">
        <div className="cargando" style={{padding: '3rem', textAlign: 'center'}}>
          <div className="spinner" style={{margin: '0 auto 1rem'}}></div>
          <p>Cargando usuarios...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="usuarios-container">
        <div className="error-state" style={{padding: '3rem', textAlign: 'center', color: '#dc2626'}}>
          <FontAwesomeIcon icon={faTimesCircle} size="2x" />
          <p style={{marginTop: '1rem'}}>{error}</p>
          <button onClick={cargarUsuarios} style={{marginTop: '1rem', padding: '0.5rem 1rem', cursor: 'pointer', border: '1px solid #dc2626', background: 'white', borderRadius: '4px'}}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="usuarios-container">
      
      {/* HEADER UNIFICADO */}
      <div className="disp-header-card">
        <div className="disp-header-content">
          <div className="disp-header-icon">
            <FontAwesomeIcon icon={faUsers} />
          </div>
          <div className="disp-header-info">
            <h1>Gestión de Usuarios</h1>
            <p>Administra los usuarios de tu empresa</p>
          </div>
          <div className="disp-header-actions">
            <button className="disp-btn-primary" onClick={() => setShowModal(true)}>
              <FontAwesomeIcon icon={faPlus} /> Nuevo Usuario
            </button>
          </div>
        </div>
      </div>

      {/* BUSCADOR Y FILTROS */}
      <div className="usuarios-filtros">
        <div className="usuarios-buscador">
          <FontAwesomeIcon icon={faSearch} className="buscador-icono" />
          <input
            type="text"
            placeholder="Buscar por nombre o email..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          {busqueda && (
            <button className="btn-clear" onClick={() => setBusqueda('')} title="Limpiar búsqueda">
              <FontAwesomeIcon icon={faTimes} />
            </button>
          )}
        </div>
        
        <div className="usuarios-filtros-group">
          <FontAwesomeIcon icon={faFilter} className="filtro-icono" />
          <select value={filtroRol} onChange={(e) => setFiltroRol(e.target.value)}>
            <option value="TODOS">Todos los roles</option>
            <option value="ADMIN_INDUSYNC">Super Admin</option>
            <option value="ADMIN_EMPRESA">Admin Empresa</option>
            <option value="TECNICO">Técnico</option>
            <option value="OPERARIO">Operario</option>
          </select>
        </div>
      </div>

      {/* TABLA DE USUARIOS */}
      <div className="table-card">
        <div className="table-responsive">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Email</th>
                <th>Rol</th>
                <th>Empresa</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuariosPaginados && usuariosPaginados.length > 0 && usuariosPaginados.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="user-cell">
                      <div className="user-avatar">
                        {(u.nombre || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="user-info">
                        <strong>{u.nombre}</strong>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="email-cell">
                      <FontAwesomeIcon icon={faEnvelope} /> {u.email}
                    </span>
                  </td>
                  <td>
                    <span className={`rol-badge ${getRolClass(u.rol)}`}>
                      <FontAwesomeIcon icon={getRolIcon(u.rol)} /> {u.rol}
                    </span>
                  </td>
                  <td>
                    <span className="empresa-cell">
                      <FontAwesomeIcon icon={faBuilding} /> {u.empresa}
                    </span>
                  </td>
                  <td>
                    <span className={`estado-badge ${u.activo ? 'activo' : 'inactivo'}`}>
                      <FontAwesomeIcon icon={u.activo ? faCheckCircle : faTimesCircle} size="xs" />
                      {u.activo ? ' Activo' : ' Inactivo'}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button className="btn-icon btn-edit" onClick={() => alert('Función editar: Implementar PATCH /api/admin/usuarios/:id')} title="Editar">
                        <FontAwesomeIcon icon={faEdit} />
                      </button>
                      <button className="btn-icon btn-delete" onClick={() => handleEliminar(u.id)} title="Eliminar">
                        <FontAwesomeIcon icon={faTrash} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              
              {(!usuariosPaginados || usuariosPaginados.length === 0) && (
                <tr>
                  <td colSpan="6" className="empty-state">
                    <FontAwesomeIcon icon={faUserPlus} size="3x" />
                    <p>
                      {usuarios && usuarios.length === 0 
                        ? 'No hay usuarios registrados.' 
                        : 'No se encontraron usuarios con los filtros aplicados.'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {usuariosFiltrados && usuariosFiltrados.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            onItemsPerPageChange={setItemsPerPage}
            totalItems={usuariosFiltrados.length}
          />
        )}
      </div>

      {/* MODAL NUEVO USUARIO */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3><FontAwesomeIcon icon={faUserPlus} /> Nuevo Usuario</h3>
              <button className="btn-close" onClick={() => setShowModal(false)}>
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Nombre completo</label>
                <input type="text" name="nombre" value={formData.nombre} onChange={handleChange} required placeholder="Ej: Carlos Rodríguez" />
              </div>
              <div className="form-group">
                <label>Correo electrónico</label>
                <input type="email" name="email" value={formData.email} onChange={handleChange} required placeholder="carlos@empresa.com" />
              </div>
              <div className="form-group">
                <label>Contraseña temporal</label>
                <input type="password" name="password" value={formData.password} onChange={handleChange} required placeholder="••••••••" />
              </div>
              <div className="form-group">
                <label>Rol</label>
                <select name="rol" value={formData.rol} onChange={handleChange} required>
                  <option value="OPERARIO">Operario</option>
                  <option value="TECNICO">Técnico</option>
                  <option value="ADMIN_EMPRESA">Administrador de Empresa</option>
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn-primary">
                  <FontAwesomeIcon icon={faUserPlus} /> Crear Usuario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Usuarios;