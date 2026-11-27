// Componente raíz: une la cabecera, el temporizador, la tarea activa y la lista de tareas
import { useEffect, useState } from 'react';
import Navbar from './components/navbar.jsx';
import Timer from './components/timer.jsx';
import TaskForm from './components/task_form.jsx';
import TaskList from './components/task_list.jsx';
import { taskApi } from './services/api.js';

const App = () => {
  const [tasks, setTasks] = useState([]);
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Carga las tareas al abrir la aplicación
  useEffect(() => {
    taskApi
      .list()
      .then(setTasks)
      .catch((error) => setErrorMessage(error.message));
  }, []);

  // Guarda la tarea nueva y cierra el formulario
  const createTask = async (input) => {
    const newTask = await taskApi.create(input);
    setTasks((current) => [...current, newTask]);
    setIsFormOpen(false);
  };

  const toggleCompleted = async (task) => {
    try {
      const updatedTask = await taskApi.setCompleted(task.id, !task.isCompleted);
      setTasks((current) => current.map((item) => (item.id === updatedTask.id ? updatedTask : item)));
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  const removeTask = async (task) => {
    try {
      await taskApi.remove(task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      if (activeTaskId === task.id) {
        setActiveTaskId(null);
      }
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  // Suma un pomodoro terminado a la tarea activa, si hay una seleccionada
  const completePomodoro = async () => {
    if (activeTaskId === null) {
      return;
    }
    try {
      const updatedTask = await taskApi.addPomodoro(activeTaskId);
      setTasks((current) => current.map((item) => (item.id === updatedTask.id ? updatedTask : item)));
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  const activeTask = tasks.find((task) => task.id === activeTaskId);
  const totalCompleted = tasks.reduce((sum, task) => sum + task.completedPomodoros, 0);
  const totalEstimated = tasks.reduce((sum, task) => sum + task.estimatedPomodoros, 0);

  return (
    <>
      <Navbar />

      <Timer onPomodoroFinished={completePomodoro} />

      {activeTask && <p className="active-task">{activeTask.title}</p>}

      <section className="glass-card tasks-panel">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="tasks-title">Tareas</h2>
          {!isFormOpen && (
            <button type="button" className="glass-button" onClick={() => setIsFormOpen(true)}>
              Agregar tarea
            </button>
          )}
        </div>

        {isFormOpen && <TaskForm onSave={createTask} onCancel={() => setIsFormOpen(false)} />}

        {errorMessage && <p className="task-error" role="alert">{errorMessage}</p>}

        <TaskList
          tasks={tasks}
          activeTaskId={activeTaskId}
          onSelect={setActiveTaskId}
          onToggleCompleted={toggleCompleted}
          onRemove={removeTask}
        />
      </section>

      <footer className="glass-card summary-bar">
        <span>Pomos:</span>
        <strong>{totalCompleted}</strong>
        <span>/ {totalEstimated}</span>
      </footer>
    </>
  );
};

export default App;
