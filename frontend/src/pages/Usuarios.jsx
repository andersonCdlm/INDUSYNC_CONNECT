import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './Usuarios.css';

const API_MANAGE = 'http://localhost:3000';

const Usuarios = () => {
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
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
      
      // Si es ADMIN_EMPRESA, filtrar solo los de su empresa
      const usuariosFiltrados = user.role === 'ADMIN_EMPRESA' 
        ? response.data.data.filter(u => u.id_empresa === user.id_empresa)
        : response.data.data;
      
      setUsuarios(usuariosFiltrados);
    } catch (error) {
      console.error('Error cargando usuarios:', error);
    } finally {
      setLoading(false);
    }
  };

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
        id_empresa: user.id_empresa // Asignar automáticamente la empresa del admin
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

  if (loading) return <div className="cargando">Cargando usuarios...</div>;

  return (
    <div className="usuarios-page">
      <div className="page-header">
        <div>
          <h2>👥 Gestión de Usuarios</h2>
          <p>Administra los usuarios de tu empresa</p>
        </div>
        <button className="btn-primary" onClick={() => setShowModal(true)}>
          ➕ Nuevo Usuario
        </button>
      </div>

      <div className="usuarios-grid">
        {usuarios.map((u) => (
          <div key={u.id_usuario} className="usuario-card">
            <div className="usuario-header">
              <div className="usuario-avatar">
                {u.nombre.charAt(0).toUpperCase()}
              </div>
              <div className="usuario-info">
                <h3>{u.nombre || u.nombre_usuario}</h3>
                <span className={`rol-badge rol-${u.rol?.toLowerCase() || 'operario'}`}>
                  {u.rol || 'OPERARIO'}
                </span>
              </div>
            </div>
            <div className="usuario-details">
              <p>📧 {u.email}</p>
              <p>🏢 {u.empresa || 'Sin empresa'}</p>
            </div>
            <div className="usuario-actions">
              <button className="btn-editar" onClick={() => alert('Función editar próximamente')}>
                ✏️ Editar
              </button>
              <button className="btn-eliminar" onClick={() => handleEliminar(u.id_usuario)}>
                🗑️ Eliminar
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* MODAL NUEVO USUARIO */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>➕ Nuevo Usuario</h3>
              <button className="btn-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Nombre completo</label>
                <input
                  type="text"
                  name="nombre"
                  value={formData.nombre}
                  onChange={handleChange}
                  required
                  placeholder="Ej: Carlos Rodríguez"
                />
              </div>
              <div className="form-group">
                <label>Correo electrónico</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  placeholder="carlos@empresa.com"
                />
              </div>
              <div className="form-group">
                <label>Contraseña temporal</label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  placeholder="••••••••"
                />
              </div>
              <div className="form-group">
                <label>Rol</label>
                <select
                  name="rol"
                  value={formData.rol}
                  onChange={handleChange}
                  required
                >
                  <option value="OPERARIO">Operario (solo lectura)</option>
                  <option value="TECNICO">Técnico (mantenimiento)</option>
                  <option value="ADMIN_EMPRESA">Administrador</option>
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  Crear Usuario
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