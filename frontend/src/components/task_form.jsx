// Formulario para crear o editar una tarea con nombre, pomodoros y proyecto
import { useState } from 'react';

// Convierte cualquier valor en un entero de al menos 1; si no es válido, devuelve 1
const toPositiveInteger = (value) => {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number >= 1 ? number : 1;
};

const TaskForm = ({
  initialTask = null,
  projects = [],
  onCreateProject,
  onManageProjects = () => {},
  onSave,
  onCancel,
}) => {
  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [estimatedPomodoros, setEstimatedPomodoros] = useState(
    String(initialTask?.estimatedPomodoros ?? 1)
  );
  const [projectId, setProjectId] = useState(
    initialTask?.project ? String(initialTask.project.id) : ''
  );
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [projectError, setProjectError] = useState('');
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const isEditing = Boolean(initialTask);

  // Sube o baja los pomodoros estimados con los botones
  const changeEstimate = (change) => {
    setEstimatedPomodoros((current) => String(toPositiveInteger(Number(current) + change)));
  };

  // Al salir del campo corrige el valor escrito a mano (por ejemplo, 0 o vacío pasan a 1)
  const fixEstimate = () => {
    setEstimatedPomodoros((current) => String(toPositiveInteger(current)));
  };

  // Crea un proyecto desde el formulario y lo deja seleccionado
  const handleCreateProject = async () => {
    const name = newProjectName.trim();
    if (!name) {
      setProjectError('Escribe un nombre para el proyecto');
      return;
    }

    setIsSavingProject(true);
    setProjectError('');
    try {
      const project = await onCreateProject(name);
      setProjectId(String(project.id));
      setNewProjectName('');
      setIsCreatingProject(false);
    } catch (error) {
      setProjectError(error.message);
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!title.trim()) {
      setErrorMessage('Escribe un nombre para la tarea');
      return;
    }

    try {
      await onSave({
        title: title.trim(),
        estimatedPomodoros: toPositiveInteger(estimatedPomodoros),
        projectId: projectId === '' ? null : Number(projectId),
      });
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  return (
    <form className="task-form" onSubmit={handleSubmit} aria-label={isEditing ? 'Editar tarea' : 'Nueva tarea'}>
      <input
        className="task-input"
        type="text"
        placeholder="¿En qué vas a trabajar?"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        aria-label="Nombre de la tarea"
      />

      <div className="project-control">
        <label className="project-label" htmlFor="task-project">Proyecto</label>
        <div className="project-select-row">
          <select
            id="task-project"
            className="task-input project-select"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
          >
            <option value="">Sin proyecto</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>{project.name}</option>
            ))}
          </select>
          <button
            type="button"
            className="glass-button"
            onClick={() => setIsCreatingProject((open) => !open)}
          >
            {isCreatingProject ? 'Cancelar' : 'Nuevo'}
          </button>
          <button type="button" className="glass-button" onClick={onManageProjects}>
            Gestionar
          </button>
        </div>

        {isCreatingProject && (
          <div className="project-inline-form">
            <input
              className="task-input"
              type="text"
              placeholder="Nombre del proyecto"
              value={newProjectName}
              onChange={(event) => setNewProjectName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  handleCreateProject();
                }
              }}
              aria-label="Nombre del nuevo proyecto"
            />
            <button
              type="button"
              className="glass-button glass-button--strong"
              onClick={handleCreateProject}
              disabled={isSavingProject}
            >
              {isSavingProject ? 'Creando...' : 'Crear'}
            </button>
          </div>
        )}

        {projectError && <p className="task-error" role="alert">{projectError}</p>}
      </div>

      <div className="estimate-control">
        <span>Pomodoros estimados</span>
        <button type="button" className="glass-button" aria-label="Quitar un pomodoro" onClick={() => changeEstimate(-1)}>
          −
        </button>
        <input
          className="task-input estimate-input"
          type="number"
          min="1"
          step="1"
          value={estimatedPomodoros}
          onChange={(event) => setEstimatedPomodoros(event.target.value)}
          onBlur={fixEstimate}
          aria-label="Pomodoros estimados"
        />
        <button type="button" className="glass-button" aria-label="Agregar un pomodoro" onClick={() => changeEstimate(1)}>
          +
        </button>
      </div>

      {errorMessage && <p className="task-error" role="alert">{errorMessage}</p>}

      <div className="d-flex justify-content-end gap-2">
        <button type="button" className="glass-button" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="glass-button glass-button--strong">
          {isEditing ? 'Guardar cambios' : 'Guardar'}
        </button>
      </div>
    </form>
  );
};

export default TaskForm;
