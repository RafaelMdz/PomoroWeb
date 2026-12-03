// Ventana para crear, renombrar y archivar los proyectos del usuario
import { useEffect, useState } from 'react';

const ProjectManager = ({ projects, onCreate, onRename, onArchive, onClose }) => {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Cierra la ventana con la tecla Escape
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Cierra la ventana al hacer clic fuera de la tarjeta
  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  // Crea un proyecto con el nombre escrito
  const handleCreate = async () => {
    const name = newName.trim();
    if (!name) {
      setErrorMessage('Escribe un nombre para el proyecto');
      return;
    }

    setIsSaving(true);
    setErrorMessage('');
    try {
      await onCreate(name);
      setNewName('');
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Guarda el nuevo nombre del proyecto en edición
  const handleRename = async (project) => {
    const name = editingName.trim();
    if (!name) {
      setErrorMessage('Escribe un nombre para el proyecto');
      return;
    }

    setIsSaving(true);
    setErrorMessage('');
    try {
      await onRename(project, name);
      setEditingId(null);
      setEditingName('');
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Pide confirmación antes de archivar, porque las tareas quedarán sin proyecto
  const handleArchive = async (project) => {
    const confirmed = window.confirm(
      `¿Archivar el proyecto "${project.name}"? Sus tareas quedarán sin proyecto.`
    );
    if (!confirmed) {
      return;
    }

    setIsSaving(true);
    setErrorMessage('');
    try {
      await onArchive(project);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-backdrop-custom" role="presentation" onMouseDown={handleBackdropClick}>
      <section
        className="glass-card project-manager"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-manager-title"
      >
        <div className="project-manager__header">
          <h2 id="project-manager-title" className="tasks-title">Proyectos</h2>
          <button type="button" className="task-icon-button" aria-label="Cerrar proyectos" onClick={onClose}>
            <i className="bi bi-x-lg"></i>
          </button>
        </div>

        <div className="project-create">
          <input
            className="task-input"
            type="text"
            placeholder="Nombre del nuevo proyecto"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                handleCreate();
              }
            }}
            aria-label="Nombre del nuevo proyecto"
          />
          <button
            type="button"
            className="glass-button glass-button--strong"
            onClick={handleCreate}
            disabled={isSaving}
          >
            Crear
          </button>
        </div>

        {errorMessage && <p className="task-error" role="alert">{errorMessage}</p>}

        {projects.length === 0 ? (
          <p className="task-empty">Aún no tienes proyectos. Crea uno para organizar tus tareas.</p>
        ) : (
          <ul className="project-list list-unstyled">
            {projects.map((project) => (
              <li key={project.id} className="project-item">
                {editingId === project.id ? (
                  <div className="project-inline-form">
                    <input
                      className="task-input"
                      type="text"
                      value={editingName}
                      onChange={(event) => setEditingName(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          handleRename(project);
                        }
                      }}
                      aria-label={`Nuevo nombre para ${project.name}`}
                    />
                    <button
                      type="button"
                      className="glass-button glass-button--strong"
                      onClick={() => handleRename(project)}
                      disabled={isSaving}
                    >
                      Guardar
                    </button>
                    <button
                      type="button"
                      className="glass-button"
                      onClick={() => {
                        setEditingId(null);
                        setEditingName('');
                        setErrorMessage('');
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="project-item__name">{project.name}</span>
                    <div className="project-item__actions">
                      <button
                        type="button"
                        className="task-icon-button"
                        aria-label={`Renombrar ${project.name}`}
                        onClick={() => {
                          setEditingId(project.id);
                          setEditingName(project.name);
                          setErrorMessage('');
                        }}
                      >
                        <i className="bi bi-pencil"></i>
                      </button>
                      <button
                        type="button"
                        className="task-icon-button"
                        aria-label={`Archivar ${project.name}`}
                        onClick={() => handleArchive(project)}
                        disabled={isSaving}
                      >
                        <i className="bi bi-archive"></i>
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default ProjectManager;
