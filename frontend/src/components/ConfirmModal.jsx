/* ============================================================
  ConfirmModal.jsx — Modal de confirmación para acciones críticas
  (INDUSYNC CONNECT)
  ============================================================ */
import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faExclamationTriangle, faRightFromBracket, faXmark, faPersonRunning } from '@fortawesome/free-solid-svg-icons';
import './ConfirmModal.css';

const ConfirmModal = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title = '¿Estás seguro?', 
  message = 'Esta acción no se puede deshacer.',
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  type = 'warning' // 'warning', 'danger', 'info'
}) => {
  if (!isOpen) return null;

  const getTypeClass = () => {
    switch (type) {
      case 'danger': return 'modal-danger';
      case 'info': return 'modal-info';
      default: return 'modal-warning';
    }
  };

  return (
    <div className="confirm-modal-overlay" onClick={onClose}>
      <div className={`confirm-modal ${getTypeClass()}`} onClick={(e) => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose}>
          <FontAwesomeIcon icon={faXmark} />
        </button>
        
        <div className="modal-icon-container">
          <div className="modal-icon exit-icon">
            <FontAwesomeIcon icon={faPersonRunning} />
          </div>
        </div>
        
        <h3 className="modal-title">{title}</h3>
        <p className="modal-message">{message}</p>
        
        <div className="modal-actions">
          <button className="btn-modal-cancel" onClick={onClose}>
            {cancelText}
          </button>
          <button className="btn-modal-confirm" onClick={onConfirm}>
            <FontAwesomeIcon icon={faRightFromBracket} />
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;