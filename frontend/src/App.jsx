// Componente raíz: temporizador, cuenta del usuario, proyectos y lista de tareas
import { useEffect, useState } from 'react';
import Navbar from './components/navbar.jsx';
import Timer from './components/timer.jsx';
import TaskForm from './components/task_form.jsx';
import TaskList from './components/task_list.jsx';
import ProjectManager from './components/project_manager.jsx';
import ReportView from './components/report_view.jsx';
import AuthScreen from './components/auth_screen.jsx';
import { useAuth } from './context/auth_context.jsx';
import { useSessionTimer } from './hooks/use_session_timer.js';
import { readActiveTaskId, saveActiveTaskId } from './utils/timer_storage.js';
import {
  getNotificationPermission,
  requestNotificationPermission,
  showSessionNotification,
} from './utils/notifications.js';
import {
  createSoundPlayer,
  isSoundSupported,
  readSoundMuted,
  saveSoundMuted,
} from './utils/sounds.js';
import { taskApi, projectApi } from './services/api.js';

const App = () => {
  const { user, isAuthenticated, clearSession } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [isProjectManagerOpen, setIsProjectManagerOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notificationPermission, setNotificationPermission] = useState(getNotificationPermission);
  const [soundPlayer] = useState(createSoundPlayer);
  const [isSoundMuted, setIsSoundMuted] = useState(readSoundMuted);

  // Si la sesión expiró (401), la limpia y vuelve a la pantalla de acceso
  const handleApiError = (error) => {
    if (error.statusCode === 401) {
      clearSession();
      return;
    }
    setErrorMessage(error.message);
  };

  // Vuelve a cargar las tareas para refrescar los pomodoros completados
  const refreshTasks = async () => {
    try {
      const list = await taskApi.list();
      setTasks(list);
    } catch (error) {
      handleApiError(error);
    }
  };

  // Temporizador sincronizado con las sesiones del backend
  const timer = useSessionTimer({
    isAuthenticated,
    userId: user?.id ?? null,
    activeTaskId,
    onPomodoroCompleted: refreshTasks,
    // Aviso del sistema y sonido al terminar una sesión con la app abierta
    onSessionCompleted: (session) => {
      showSessionNotification(session.sessionType, session.id);
      soundPlayer.play(session.sessionType);
    },
    onUnauthorized: clearSession,
  });

  // Pide permiso al navegador para mostrar notificaciones
  const enableNotifications = async () => {
    const permission = await requestNotificationPermission();
    setNotificationPermission(permission);
  };

  // Activa o silencia los sonidos de fin de sesión
  const toggleSound = () => {
    const nextMuted = !isSoundMuted;
    setIsSoundMuted(nextMuted);
    saveSoundMuted(nextMuted);
    if (!nextMuted) {
      soundPlayer.unlock();
    }
  };

  // Cierra la sesión ante un 401 y relanza el error para que el formulario lo muestre
  const throwActionError = (error) => {
    if (error.statusCode === 401) {
      clearSession();
    }
    throw error;
  };

  // Carga tareas y proyectos con sesión activa y los limpia al cerrar sesión
  useEffect(() => {
    if (!isAuthenticated) {
      setTasks([]);
      setProjects([]);
      setActiveTaskId(null);
      setIsFormOpen(false);
      setEditingTaskId(null);
      setIsProjectManagerOpen(false);
      setIsReportOpen(false);
      setErrorMessage('');
      return undefined;
    }

    let isActive = true;
    Promise.all([taskApi.list(), projectApi.list()])
      .then(([taskList, projectList]) => {
        if (isActive) {
          setTasks(taskList);
          setProjects(projectList);

          const storedActiveTaskId = readActiveTaskId(user?.id);
          if (storedActiveTaskId && taskList.some((task) => task.id === storedActiveTaskId)) {
            setActiveTaskId(storedActiveTaskId);
          } else if (storedActiveTaskId) {
            saveActiveTaskId(user?.id, null);
          }
        }
      })
      .catch((error) => {
        if (isActive) {
          handleApiError(error);
        }
      });

    return () => {
      isActive = false;
    };
  }, [isAuthenticated, user?.id]);

  // Si hay una sesión activa, su tarea manda sobre la selección guardada
  useEffect(() => {
    if (timer.sessionTaskId && timer.sessionTaskId !== activeTaskId) {
      setActiveTaskId(timer.sessionTaskId);
      saveActiveTaskId(user?.id, timer.sessionTaskId);
    }
  }, [timer.sessionTaskId, activeTaskId, user?.id]);

  // Selecciona la tarea activa y la guarda para la próxima vez
  const selectTask = (taskId) => {
    setActiveTaskId(taskId);
    saveActiveTaskId(user?.id, taskId);
  };

  // Guarda la tarea nueva y cierra el formulario
  const createTask = async (input) => {
    const newTask = await taskApi.create(input);
    setTasks((current) => [...current, newTask]);
    setIsFormOpen(false);
    setErrorMessage('');
  };

  // Guarda los cambios de la tarea en edición y cierra el formulario
  const updateTask = async (input) => {
    const updatedTask = await taskApi.update(editingTaskId, input);
    setTasks((current) => current.map((item) => (item.id === updatedTask.id ? updatedTask : item)));
    setEditingTaskId(null);
    setErrorMessage('');
  };

  // Abre el formulario para crear y cierra el de edición
  const startCreating = () => {
    setEditingTaskId(null);
    setIsFormOpen(true);
  };

  // Abre el formulario con los datos de la tarea que se va a editar
  const startEditing = (task) => {
    setIsFormOpen(false);
    setEditingTaskId(task.id);
  };

  // Cierra cualquier formulario abierto
  const closeForm = () => {
    setIsFormOpen(false);
    setEditingTaskId(null);
  };

  const toggleCompleted = async (task) => {
    try {
      const updatedTask = await taskApi.setCompleted(task.id, !task.isCompleted);
      setTasks((current) => current.map((item) => (item.id === updatedTask.id ? updatedTask : item)));
    } catch (error) {
      handleApiError(error);
    }
  };

  const removeTask = async (task) => {
    try {
      await taskApi.remove(task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      if (activeTaskId === task.id) {
        setActiveTaskId(null);
        saveActiveTaskId(user?.id, null);
      }
      if (editingTaskId === task.id) {
        setEditingTaskId(null);
      }
    } catch (error) {
      handleApiError(error);
    }
  };

  // Crea un proyecto y lo deja disponible en el formulario de tareas
  const createProject = async (name) => {
    try {
      const project = await projectApi.create({ name });
      setProjects((current) =>
        [...current, project].sort((first, second) => first.name.localeCompare(second.name))
      );
      setErrorMessage('');
      return project;
    } catch (error) {
      throwActionError(error);
    }
  };

  // Renombra un proyecto y actualiza la lista
  const renameProject = async (project, name) => {
    try {
      const updatedProject = await projectApi.update(project.id, { name });
      setProjects((current) =>
        current
          .map((item) => (item.id === updatedProject.id ? updatedProject : item))
          .sort((first, second) => first.name.localeCompare(second.name))
      );
      setErrorMessage('');
      return updatedProject;
    } catch (error) {
      throwActionError(error);
    }
  };

  // Archiva un proyecto y desasocia sus tareas en la interfaz
  const archiveProject = async (project) => {
    try {
      await projectApi.remove(project.id);
      setProjects((current) => current.filter((item) => item.id !== project.id));
      setTasks((current) =>
        current.map((task) =>
          task.project?.id === project.id ? { ...task, project: null } : task
        )
      );
      setIsFormOpen(false);
      setEditingTaskId(null);
      setErrorMessage('');
    } catch (error) {
      throwActionError(error);
    }
  };

  const activeTask = tasks.find((task) => task.id === activeTaskId);
  const editingTask = tasks.find((task) => task.id === editingTaskId) ?? null;
  const isTaskFormOpen = isFormOpen || Boolean(editingTask);
  const totalCompleted = tasks.reduce((sum, task) => sum + task.completedPomodoros, 0);
  const totalEstimated = tasks.reduce((sum, task) => sum + task.estimatedPomodoros, 0);

  return (
    <div className={isAuthenticated ? 'app-shell' : 'app-shell app-shell--auth'}>
      <Navbar
        notificationPermission={notificationPermission}
        onEnableNotifications={enableNotifications}
        isSoundMuted={isSoundMuted}
        isSoundSupported={isSoundSupported()}
        onToggleSound={toggleSound}
        onOpenReports={() => setIsReportOpen(true)}
      />

      {!isAuthenticated ? (
        <main className="auth-main">
          <AuthScreen />
        </main>
      ) : (
        <>
          <Timer
            mode={timer.mode}
            remainingSeconds={timer.remainingSeconds}
            isRunning={timer.isRunning}
            isPaused={timer.isPaused}
            todayPomodoros={timer.todayPomodoros}
            notice={timer.notice}
            errorMessage={timer.errorMessage}
            onToggle={() => {
              soundPlayer.unlock();
              timer.toggle();
            }}
            onSkip={() => {
              soundPlayer.unlock();
              timer.skip();
            }}
            onSelectMode={timer.selectMode}
            onDismissNotice={timer.dismissNotice}
          />

          {activeTask && (
            <p className="active-task">
              <span>{activeTask.title}</span>
              {activeTask.project && (
                <span className="active-task__project">{activeTask.project.name}</span>
              )}
            </p>
          )}

          <section className="glass-card tasks-panel">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h2 className="tasks-title">Tareas</h2>
              {!isTaskFormOpen && (
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="glass-button"
                    onClick={() => setIsProjectManagerOpen(true)}
                  >
                    Proyectos
                  </button>
                  <button type="button" className="glass-button" onClick={startCreating}>
                    Agregar tarea
                  </button>
                </div>
              )}
            </div>

            {isTaskFormOpen && (
              <TaskForm
                key={editingTask ? `edit-${editingTask.id}` : 'new'}
                initialTask={editingTask}
                projects={projects}
                onCreateProject={createProject}
                onManageProjects={() => setIsProjectManagerOpen(true)}
                onSave={editingTask ? updateTask : createTask}
                onCancel={closeForm}
              />
            )}

            {errorMessage && <p className="task-error" role="alert">{errorMessage}</p>}

            <TaskList
              tasks={tasks}
              activeTaskId={activeTaskId}
              onSelect={selectTask}
              onToggleCompleted={toggleCompleted}
              onEdit={startEditing}
              onRemove={removeTask}
              isSelectionDisabled={timer.isSessionActive}
            />
          </section>

          <footer className="glass-card summary-bar">
            <span>Pomos:</span>
            <strong>{totalCompleted}</strong>
            <span>/ {totalEstimated}</span>
          </footer>
        </>
      )}

      {isProjectManagerOpen && isAuthenticated && (
        <ProjectManager
          projects={projects}
          onCreate={createProject}
          onRename={renameProject}
          onArchive={archiveProject}
          onClose={() => setIsProjectManagerOpen(false)}
        />
      )}

      {isReportOpen && isAuthenticated && (
        <ReportView
          onClose={() => setIsReportOpen(false)}
          onUnauthorized={clearSession}
        />
      )}
    </div>
  );
};

export default App;
