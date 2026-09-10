/* ============================================================
  Usuarios.jsx — Gestión de Usuarios ADMIN_EMPRESA
  INDUSYNC CONNECT
  ============================================================ */

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faUsers, faPlus, faUserPlus, faEnvelope, faBuilding,
  faEdit, faTrash, faTimes, faUserShield, faUserCog, faUser,
  faSearch, faFilter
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
  
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('TODOS');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  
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
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    
    try {
      const response = await axios.get(`${API_MANAGE}/api/usuarios`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const datos = response.data.data || response.data;
      const usuariosFiltrados = user.role === 'ADMIN_EMPRESA' 
        ? datos.filter(u => u.id_empresa === user.id_empresa)
        : datos;
      
      setUsuarios(Array.isArray(usuariosFiltrados) ? usuariosFiltrados : []);
    } catch (error) {
      console.error('Error cargando usuarios:', error);
      setUsuarios([]);
    } finally {
      setLoading(false);
    }
  };

  const usuariosFiltrados = useMemo(() => {
    return usuarios.filter(u => {
      const nombre = (u.nombre || u.nombre_usuario || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const rol = (u.rol || '').toUpperCase();
      
      const coincideBusqueda = nombre.includes(busqueda.toLowerCase()) || email.includes(busqueda.toLowerCase());
      const coincideRol = filtroRol === 'TODOS' || rol === filtroRol;
      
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
      await axios.post(`${API_MANAGE}/api/usuarios`, {
        ...formData,
        id_empresa: user.id_empresa
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setShowModal(false);
      setFormData({ nombre: '', email: '', password: '', rol: 'OPERARIO', id_empresa: null });
      cargarUsuarios();
      alert('Usuario creado correctamente');
    } catch (error) {
      console.error('Error creando usuario:', error);
      alert('Error al crear el usuario');
    }
  };

  const handleEliminar = async (id) => {
    if (!window.confirm('¿Está seguro de eliminar este usuario?')) return;
    
    const token = localStorage.getItem('token');
    try {
      await axios.delete(`${API_MANAGE}/api/usuarios/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      cargarUsuarios();
      alert('Usuario eliminado correctamente');
    } catch (error) {
      console.error('Error eliminando usuario:', error);
      alert('Error al eliminar el usuario');
    }
  };

  const getRolIcon = (rol) => {
    switch (rol?.toUpperCase()) {
      case 'ADMIN_EMPRESA': return faUserShield;
      case 'TECNICO': return faUserCog;
      default: return faUser;
    }
  };

  const getRolClass = (rol) => {
    return 'rol-' + (rol || 'operario').toLowerCase().replace('_', '-');
  };

  if (loading) return <div className="cargando"><div className="spinner"></div><p>Cargando usuarios...</p></div>;

  return (
    // ⚠️ IMPORTANTE: Debe ser "usuarios-container" para que el CSS aplique el padding correcto
    <div className="usuarios-container">
      
      {/* ⚠️ IMPORTANTE: Este es el header unificado que coincide con el CSS */}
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

      {/* ===== BUSCADOR Y FILTROS ===== */}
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
            <option value="ADMIN_EMPRESA">Administrador</option>
            <option value="TECNICO">Técnico</option>
            <option value="OPERARIO">Operario</option>
          </select>
        </div>
      </div>

      {/* ===== TABLA DE USUARIOS ===== */}
      <div className="table-card">
        <div className="table-responsive">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Email</th>
                <th>Rol</th>
                <th>Empresa</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuariosPaginados.map((u) => (
                <tr key={u.id_usuario}>
                  <td>
                    <div className="user-cell">
                      <div className="user-avatar">
                        {(u.nombre || u.nombre_usuario || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="user-info">
                        <strong>{u.nombre || u.nombre_usuario || 'Sin nombre'}</strong>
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
                      <FontAwesomeIcon icon={getRolIcon(u.rol)} /> {u.rol || 'OPERARIO'}
                    </span>
                  </td>
                  <td>
                    <span className="empresa-cell">
                      <FontAwesomeIcon icon={faBuilding} /> {u.empresa || 'Sin empresa'}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button className="btn-icon btn-edit" onClick={() => alert('Función editar próximamente')} title="Editar">
                        <FontAwesomeIcon icon={faEdit} />
                      </button>
                      <button className="btn-icon btn-delete" onClick={() => handleEliminar(u.id_usuario)} title="Eliminar">
                        <FontAwesomeIcon icon={faTrash} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              
              {usuariosPaginados.length === 0 && (
                <tr>
                  <td colSpan="5" className="empty-state">
                    <FontAwesomeIcon icon={faUserPlus} size="3x" />
                    <p>
                      {usuarios.length === 0 
                        ? 'No hay usuarios registrados en tu empresa.' 
                        : 'No se encontraron usuarios con los filtros aplicados.'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {usuariosFiltrados.length > 0 && (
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

      {/* ===== MODAL NUEVO USUARIO ===== */}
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
                  <option value="OPERARIO">Operario (solo lectura)</option>
                  <option value="TECNICO">Técnico (mantenimiento)</option>
                  <option value="ADMIN_EMPRESA">Administrador</option>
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