// Lista de tareas: marcar como terminada, seleccionar como activa, ver progreso, editar y borrar
const TaskList = ({
  tasks,
  activeTaskId,
  onSelect,
  onToggleCompleted,
  onEdit,
  onRemove,
  isSelectionDisabled = false,
}) => {
  if (tasks.length === 0) {
    return <p className="task-empty">Aún no tienes tareas. Agrega una para empezar.</p>;
  }

  return (
    <ul className="task-list list-unstyled">
      {tasks.map((task) => (
        <li key={task.id} className={`task-item ${task.id === activeTaskId ? 'task-item--active' : ''}`}>
          <button
            type="button"
            className="task-icon-button"
            aria-label={task.isCompleted ? 'Desmarcar tarea' : 'Marcar tarea como terminada'}
            onClick={() => onToggleCompleted(task)}
          >
            <i className={task.isCompleted ? 'bi bi-check-circle-fill' : 'bi bi-circle'}></i>
          </button>

          <button
            type="button"
            className="task-name"
            aria-pressed={task.id === activeTaskId}
            disabled={isSelectionDisabled}
            title={isSelectionDisabled ? 'Termina o salta la sesión para cambiar de tarea' : undefined}
            onClick={() => onSelect(task.id)}
          >
            <span className="task-title-group">
              <span className={task.isCompleted ? 'task-title task-title--done' : 'task-title'}>
                {task.title}
              </span>
              {task.project && (
                <span className="task-project-badge">{task.project.name}</span>
              )}
            </span>
            <span className="task-progress">
              {task.completedPomodoros} / {task.estimatedPomodoros}
            </span>
          </button>

          <div className="task-actions">
            <button
              type="button"
              className="task-icon-button"
              aria-label="Editar tarea"
              onClick={() => onEdit(task)}
            >
              <i className="bi bi-pencil"></i>
            </button>

            <button
              type="button"
              className="task-icon-button"
              aria-label="Eliminar tarea"
              onClick={() => onRemove(task)}
            >
              <i className="bi bi-trash"></i>
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
};

export default TaskList;
