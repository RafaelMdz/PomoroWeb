// Pruebas del servicio de tareas: validaciones, edición, proyectos y aislamiento por usuario
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import taskRepository from '../src/modules/tasks/task_repository';
import { taskService, TaskError, Task } from '../src/modules/tasks';
import { projectService, Project, ProjectError } from '../src/modules/projects';

// Guarda los métodos reales para restaurarlos después de cada prueba
const originalRepository = { ...taskRepository };
const originalProjectService = { ...projectService };

afterEach(() => {
  Object.assign(taskRepository, originalRepository);
  Object.assign(projectService, originalProjectService);
});

// Comprueba que el error sea un TaskError con el código HTTP esperado
const isTaskErrorWithStatus = (statusCode: number) => (error: unknown) =>
  error instanceof TaskError && error.statusCode === statusCode;

// Comprueba que el error sea un ProjectError con el código HTTP esperado
const isProjectErrorWithStatus = (statusCode: number) => (error: unknown) =>
  error instanceof ProjectError && error.statusCode === statusCode;

// Tarea de ejemplo para devolver en las pruebas simuladas
const buildFakeTask = (overrides: Partial<Task> = {}): Task => ({
  id: 10,
  title: 'Estudiar SQL',
  estimatedPomodoros: 3,
  completedPomodoros: 1,
  isCompleted: false,
  project: null,
  createdAt: new Date('2026-11-27T00:00:00.000Z'),
  updatedAt: new Date('2026-11-27T00:00:00.000Z'),
  ...overrides,
});

// Proyecto de ejemplo para las validaciones simuladas
const buildFakeProject = (overrides: Partial<Project> = {}): Project => ({
  id: 8,
  name: 'Trabajo',
  createdAt: new Date('2026-11-27T00:00:00.000Z'),
  updatedAt: new Date('2026-11-27T00:00:00.000Z'),
  ...overrides,
});

describe('validación y aislamiento en taskService', () => {
  test('list rechaza un userId inválido con 400 y filtra por userId cuando es válido', async () => {
    await assert.rejects(taskService.list(0), isTaskErrorWithStatus(400));

    let receivedUserId = 0;
    taskRepository.findAll = async (userId) => {
      receivedUserId = userId;
      return [buildFakeTask()];
    };

    const tasks = await taskService.list(7);
    assert.equal(receivedUserId, 7);
    assert.equal(tasks.length, 1);
  });

  test('create rechaza un userId inválido con 400', async () => {
    await assert.rejects(taskService.create(0, { title: 'Leer' }), isTaskErrorWithStatus(400));
  });

  test('create rechaza un nombre vacío con 400', async () => {
    await assert.rejects(taskService.create(1, { title: '   ' }), isTaskErrorWithStatus(400));
  });

  test('create rechaza pomodoros estimados menores a 1 con 400', async () => {
    await assert.rejects(
      taskService.create(1, { title: 'Estudiar', estimatedPomodoros: 0 }),
      isTaskErrorWithStatus(400)
    );
  });

  test('create rechaza pomodoros estimados que no son enteros con 400', async () => {
    await assert.rejects(
      taskService.create(1, { title: 'Estudiar', estimatedPomodoros: 1.5 }),
      isTaskErrorWithStatus(400)
    );
  });

  test('update rechaza nombre vacío o pomodoros estimados inválidos con 400', async () => {
    await assert.rejects(
      taskService.update(1, 10, { title: '  ', estimatedPomodoros: 2 }),
      isTaskErrorWithStatus(400)
    );
    await assert.rejects(
      taskService.update(1, 10, { title: 'Nuevo nombre', estimatedPomodoros: 0 }),
      isTaskErrorWithStatus(400)
    );
    await assert.rejects(
      taskService.update(1, 0, { title: 'Nuevo nombre', estimatedPomodoros: 2 }),
      isTaskErrorWithStatus(400)
    );
  });

  test('update limpia el nombre, pasa userId e id al repositorio y devuelve la tarea editada', async () => {
    let args: {
      userId: number;
      id: number;
      title: string;
      estimatedPomodoros: number;
      projectId: number | null;
      hasProjectId: boolean;
    } | null = null;

    taskRepository.update = async (
      userId,
      id,
      title,
      estimatedPomodoros,
      projectId,
      hasProjectId
    ) => {
      args = { userId, id, title, estimatedPomodoros, projectId, hasProjectId };
      return buildFakeTask({ id, title, estimatedPomodoros });
    };

    const updated = await taskService.update(9, 15, {
      title: '  Repasar TypeScript  ',
      estimatedPomodoros: 4,
    });

    assert.deepEqual(args, {
      userId: 9,
      id: 15,
      title: 'Repasar TypeScript',
      estimatedPomodoros: 4,
      projectId: null,
      hasProjectId: false,
    });
    assert.equal(updated.title, 'Repasar TypeScript');
    assert.equal(updated.estimatedPomodoros, 4);
  });

  test('update lanza 404 si la tarea no existe o pertenece a otro usuario', async () => {
    taskRepository.update = async () => null;

    await assert.rejects(
      taskService.update(9, 999, { title: 'Editar ajena', estimatedPomodoros: 2 }),
      isTaskErrorWithStatus(404)
    );
  });

  test('setCompleted rechaza un estado que no es booleano con 400', async () => {
    await assert.rejects(taskService.setCompleted(1, 1, 'si'), isTaskErrorWithStatus(400));
  });

  test('setCompleted rechaza un id inválido con 400', async () => {
    await assert.rejects(taskService.setCompleted(1, 0, true), isTaskErrorWithStatus(400));
  });

  test('remove rechaza un id que no es entero con 400', async () => {
    await assert.rejects(taskService.remove(1, 2.5), isTaskErrorWithStatus(400));
  });
});

describe('consulta de una tarea por id', () => {
  test('getById rechaza un id inválido con 400', async () => {
    await assert.rejects(taskService.getById(1, 0), isTaskErrorWithStatus(400));
  });

  test('getById devuelve 404 si la tarea no existe', async () => {
    taskRepository.findById = async () => null;

    await assert.rejects(taskService.getById(1, 8), isTaskErrorWithStatus(404));
  });

  test('getById devuelve la tarea con su proyecto', async () => {
    let receivedUserId = 0;
    let receivedId = 0;
    taskRepository.findById = async (userId, id) => {
      receivedUserId = userId;
      receivedId = id;
      return buildFakeTask({ id, project: { id: 3, name: 'Trabajo' } });
    };

    const task = await taskService.getById(4, 8);

    assert.equal(receivedUserId, 4);
    assert.equal(receivedId, 8);
    assert.deepEqual(task.project, { id: 3, name: 'Trabajo' });
  });
});

describe('asociación de proyectos en taskService', () => {
  test('create sin projectId guarda null y no valida proyecto', async () => {
    let receivedProjectId: number | null | undefined;
    let projectWasChecked = false;
    projectService.getById = async () => {
      projectWasChecked = true;
      return buildFakeProject();
    };
    taskRepository.create = async (_userId, _title, _estimatedPomodoros, projectId) => {
      receivedProjectId = projectId;
      return buildFakeTask();
    };

    await taskService.create(1, { title: 'Leer' });

    assert.equal(projectWasChecked, false);
    assert.equal(receivedProjectId, null);
  });

  test('create con projectId válido valida el proyecto y lo guarda', async () => {
    let validatedUserId = 0;
    let validatedProjectId = 0;
    projectService.getById = async (userId, projectId) => {
      validatedUserId = userId;
      validatedProjectId = projectId;
      return buildFakeProject({ id: projectId });
    };
    taskRepository.create = async (_userId, _title, _estimatedPomodoros, projectId) =>
      buildFakeTask({ project: projectId ? { id: projectId, name: 'Trabajo' } : null });

    const task = await taskService.create(2, { title: 'Leer', projectId: 8 });

    assert.equal(validatedUserId, 2);
    assert.equal(validatedProjectId, 8);
    assert.deepEqual(task.project, { id: 8, name: 'Trabajo' });
  });

  test('create rechaza un projectId inválido con 400', async () => {
    await assert.rejects(
      taskService.create(1, { title: 'Leer', projectId: 0 }),
      isTaskErrorWithStatus(400)
    );
    await assert.rejects(
      taskService.create(1, { title: 'Leer', projectId: 1.5 }),
      isTaskErrorWithStatus(400)
    );
  });

  test('create propaga 404 si el proyecto no existe o es de otro usuario', async () => {
    projectService.getById = async () => {
      throw new ProjectError(404, 'Proyecto no encontrado');
    };

    await assert.rejects(
      taskService.create(1, { title: 'Leer', projectId: 8 }),
      isProjectErrorWithStatus(404)
    );
  });

  test('update con projectId null desasigna el proyecto', async () => {
    let receivedProjectId: number | null = 0;
    let receivedHasProjectId = false;
    taskRepository.update = async (
      _userId,
      _id,
      _title,
      _estimatedPomodoros,
      projectId,
      hasProjectId
    ) => {
      receivedProjectId = projectId;
      receivedHasProjectId = hasProjectId;
      return buildFakeTask({ project: null });
    };

    await taskService.update(1, 10, {
      title: 'Leer',
      estimatedPomodoros: 2,
      projectId: null,
    });

    assert.equal(receivedHasProjectId, true);
    assert.equal(receivedProjectId, null);
  });

  test('update con projectId válido valida el proyecto y lo guarda', async () => {
    let validatedProjectId = 0;
    let receivedProjectId: number | null = 0;
    projectService.getById = async (_userId, projectId) => {
      validatedProjectId = projectId;
      return buildFakeProject({ id: projectId });
    };
    taskRepository.update = async (
      _userId,
      _id,
      _title,
      _estimatedPomodoros,
      projectId,
      hasProjectId
    ) => {
      receivedProjectId = projectId;
      assert.equal(hasProjectId, true);
      return buildFakeTask({
        project: projectId ? { id: projectId, name: 'Trabajo' } : null,
      });
    };

    const updated = await taskService.update(1, 10, {
      title: 'Leer',
      estimatedPomodoros: 2,
      projectId: 3,
    });

    assert.equal(validatedProjectId, 3);
    assert.equal(receivedProjectId, 3);
    assert.deepEqual(updated.project, { id: 3, name: 'Trabajo' });
  });

  test('update rechaza un projectId inválido con 400', async () => {
    await assert.rejects(
      taskService.update(1, 10, {
        title: 'Leer',
        estimatedPomodoros: 2,
        projectId: -1,
      }),
      isTaskErrorWithStatus(400)
    );
  });

  test('update propaga 404 si el proyecto no existe o es de otro usuario', async () => {
    projectService.getById = async () => {
      throw new ProjectError(404, 'Proyecto no encontrado');
    };

    await assert.rejects(
      taskService.update(1, 10, {
        title: 'Leer',
        estimatedPomodoros: 2,
        projectId: 8,
      }),
      isProjectErrorWithStatus(404)
    );
  });
});
