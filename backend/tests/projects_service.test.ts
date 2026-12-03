// Pruebas del servicio de proyectos: validaciones, duplicados y aislamiento por usuario
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import projectRepository from '../src/modules/projects/project_repository';
import { projectService, Project, ProjectError } from '../src/modules/projects';

// Guarda los métodos reales del repositorio para restaurarlos después de cada prueba
const originalRepository = { ...projectRepository };

afterEach(() => {
  Object.assign(projectRepository, originalRepository);
});

// Comprueba que el error sea un ProjectError con el código HTTP esperado
const isProjectErrorWithStatus = (statusCode: number) => (error: unknown) =>
  error instanceof ProjectError && error.statusCode === statusCode;

// Proyecto de ejemplo para devolver en las pruebas simuladas
const buildFakeProject = (overrides: Partial<Project> = {}): Project => ({
  id: 5,
  name: 'Trabajo',
  createdAt: new Date('2026-12-02T00:00:00.000Z'),
  updatedAt: new Date('2026-12-02T00:00:00.000Z'),
  ...overrides,
});

describe('validación y aislamiento en projectService', () => {
  test('list rechaza un userId inválido y filtra por usuario cuando es válido', async () => {
    await assert.rejects(projectService.list(0), isProjectErrorWithStatus(400));

    let receivedUserId = 0;
    projectRepository.findAll = async (userId) => {
      receivedUserId = userId;
      return [buildFakeProject()];
    };

    const projects = await projectService.list(7);
    assert.equal(receivedUserId, 7);
    assert.equal(projects.length, 1);
  });

  test('create rechaza un userId inválido', async () => {
    await assert.rejects(
      projectService.create(0, { name: 'Trabajo' }),
      isProjectErrorWithStatus(400)
    );
  });

  test('create rechaza un nombre vacío', async () => {
    await assert.rejects(
      projectService.create(1, { name: '   ' }),
      isProjectErrorWithStatus(400)
    );
  });

  test('create rechaza un nombre de más de 60 caracteres', async () => {
    await assert.rejects(
      projectService.create(1, { name: 'a'.repeat(61) }),
      isProjectErrorWithStatus(400)
    );
  });

  test('create limpia los espacios y guarda el proyecto', async () => {
    let receivedName = '';
    projectRepository.create = async (_userId, name) => {
      receivedName = name;
      return buildFakeProject({ name });
    };

    const project = await projectService.create(3, { name: '  Estudio  ' });
    assert.equal(receivedName, 'Estudio');
    assert.equal(project.name, 'Estudio');
  });

  test('create traduce el nombre duplicado a 409', async () => {
    projectRepository.create = async () => {
      const error = new Error('duplicate') as Error & { code: string };
      error.code = '23505';
      throw error;
    };

    await assert.rejects(
      projectService.create(1, { name: 'Trabajo' }),
      isProjectErrorWithStatus(409)
    );
  });
});

describe('edición y archivo de proyectos', () => {
  test('update rechaza un id inválido', async () => {
    await assert.rejects(
      projectService.update(1, 0, { name: 'Trabajo' }),
      isProjectErrorWithStatus(400)
    );
  });

  test('update devuelve 404 si el proyecto no existe', async () => {
    projectRepository.update = async () => null;

    await assert.rejects(
      projectService.update(1, 8, { name: 'Trabajo' }),
      isProjectErrorWithStatus(404)
    );
  });

  test('update cambia el nombre del proyecto del usuario', async () => {
    let receivedId = 0;
    let receivedName = '';
    projectRepository.update = async (_userId, id, name) => {
      receivedId = id;
      receivedName = name;
      return buildFakeProject({ id, name });
    };

    const project = await projectService.update(4, 8, { name: '  Cliente  ' });
    assert.equal(receivedId, 8);
    assert.equal(receivedName, 'Cliente');
    assert.equal(project.id, 8);
  });

  test('update traduce el nombre duplicado a 409', async () => {
    projectRepository.update = async () => {
      const error = new Error('duplicate') as Error & { code: string };
      error.code = '23505';
      throw error;
    };

    await assert.rejects(
      projectService.update(1, 8, { name: 'Trabajo' }),
      isProjectErrorWithStatus(409)
    );
  });

  test('archive rechaza un id inválido', async () => {
    await assert.rejects(projectService.archive(1, -1), isProjectErrorWithStatus(400));
  });

  test('archive devuelve 404 si el proyecto no existe', async () => {
    projectRepository.archive = async () => false;

    await assert.rejects(projectService.archive(1, 8), isProjectErrorWithStatus(404));
  });

  test('archive no falla cuando el proyecto existe', async () => {
    let receivedUserId = 0;
    let receivedId = 0;
    projectRepository.archive = async (userId, id) => {
      receivedUserId = userId;
      receivedId = id;
      return true;
    };

    await projectService.archive(4, 8);
    assert.equal(receivedUserId, 4);
    assert.equal(receivedId, 8);
  });
});

describe('consulta de un proyecto por id', () => {
  test('getById rechaza un id inválido', async () => {
    await assert.rejects(projectService.getById(1, 0), isProjectErrorWithStatus(400));
  });

  test('getById devuelve 404 si el proyecto no existe', async () => {
    projectRepository.findById = async () => null;

    await assert.rejects(projectService.getById(1, 8), isProjectErrorWithStatus(404));
  });

  test('getById devuelve el proyecto del usuario', async () => {
    let receivedUserId = 0;
    let receivedId = 0;
    projectRepository.findById = async (userId, id) => {
      receivedUserId = userId;
      receivedId = id;
      return buildFakeProject({ id });
    };

    const project = await projectService.getById(4, 8);

    assert.equal(receivedUserId, 4);
    assert.equal(receivedId, 8);
    assert.equal(project.id, 8);
  });
});
