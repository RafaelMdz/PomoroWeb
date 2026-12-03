// Pruebas del cliente HTTP (authApi, taskApi.update) y del almacenamiento de sesión
import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  apiRequest,
  authApi,
  clearStoredSession,
  readStoredSession,
  saveStoredSession,
  taskApi,
  projectApi,
  sessionApi,
  reportApi,
} from '../src/services/api.js';

// Simula localStorage en Node para probar sin navegador
const createFakeStorage = () => {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
};

const originalFetch = globalThis.fetch;

beforeEach(() => {
  globalThis.localStorage = createFakeStorage();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('almacenamiento de sesión en localStorage', () => {
  test('saveStoredSession guarda token y user, y readStoredSession los recupera', () => {
    const session = {
      token: 'jwt-123',
      user: { id: 4, email: 'ana@correo.com', username: 'ana_dev' },
    };

    saveStoredSession(session);

    assert.equal(globalThis.localStorage.getItem('token'), 'jwt-123');
    assert.deepEqual(readStoredSession(), session);
  });

  test('clearStoredSession borra tanto el token como el usuario y soporta JSON corrupto', () => {
    globalThis.localStorage.setItem('token', 'jwt-123');
    globalThis.localStorage.setItem('user', '{invalido');

    assert.equal(readStoredSession(), null);

    clearStoredSession();
    assert.equal(globalThis.localStorage.getItem('token'), null);
    assert.equal(globalThis.localStorage.getItem('user'), null);
  });

  test('readStoredSession devuelve null si el usuario guardado no tiene un id numérico', () => {
    globalThis.localStorage.setItem('token', 'jwt-123');
    globalThis.localStorage.setItem('user', JSON.stringify({ username: 'ana_dev' }));

    assert.equal(readStoredSession(), null);
  });
});

describe('apiRequest', () => {
  test('lanza un error con el mensaje del servidor y su statusCode', async () => {
    globalThis.fetch = async () => ({
      ok: false,
      status: 409,
      json: async () => ({
        statusCode: 409,
        error: true,
        message: 'El correo o el nombre de usuario ya está registrado',
      }),
    });

    await assert.rejects(
      apiRequest('/auth/register', { method: 'POST', body: '{}' }),
      (error) =>
        error.message === 'El correo o el nombre de usuario ya está registrado' &&
        error.statusCode === 409
    );
  });

  test('envía la zona horaria del navegador en X-Time-Zone', async () => {
    let calledOptions = null;

    globalThis.fetch = async (_url, options) => {
      calledOptions = options;
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', data: [] }),
      };
    };

    await apiRequest('/sessions/state');

    assert.equal(typeof calledOptions.headers['X-Time-Zone'], 'string');
    assert.ok(calledOptions.headers['X-Time-Zone'].length > 0);
  });
});

describe('authApi y taskApi.update', () => {
  test('authApi.register envía POST /auth/register y devuelve data', async () => {
    let calledUrl = '';
    let calledOptions = null;

    globalThis.fetch = async (url, options) => {
      calledUrl = url;
      calledOptions = options;
      return {
        ok: true,
        status: 201,
        json: async () => ({
          status: 'ok',
          data: {
            token: 'jwt-nuevo',
            user: { id: 1, email: 'ana@correo.com', username: 'ana_dev' },
          },
        }),
      };
    };

    const result = await authApi.register({
      email: 'ana@correo.com',
      username: 'ana_dev',
      password: 'password123',
    });

    assert.ok(calledUrl.endsWith('/auth/register'));
    assert.equal(calledOptions.method, 'POST');
    assert.equal(result.token, 'jwt-nuevo');
    assert.equal(result.user.username, 'ana_dev');
  });

  test('authApi.login envía POST /auth/login y devuelve data', async () => {
    let calledUrl = '';

    globalThis.fetch = async (url) => {
      calledUrl = url;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          status: 'ok',
          data: {
            token: 'jwt-login',
            user: { id: 2, email: 'ana@correo.com', username: 'ana_dev' },
          },
        }),
      };
    };

    const result = await authApi.login({ identifier: 'ana_dev', password: 'password123' });

    assert.ok(calledUrl.endsWith('/auth/login'));
    assert.equal(result.token, 'jwt-login');
  });

  test('authApi.logout y authApi.deleteAccount envían el token Bearer guardado', async () => {
    globalThis.localStorage.setItem('token', 'jwt-activo');
    const calls = [];

    globalThis.fetch = async (url, options) => {
      calls.push({ url, method: options.method, auth: options.headers.Authorization });
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', message: 'ok' }),
      };
    };

    await authApi.logout();
    await authApi.deleteAccount();

    assert.equal(calls.length, 2);
    assert.ok(calls[0].url.endsWith('/auth/logout'));
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].auth, 'Bearer jwt-activo');
    assert.ok(calls[1].url.endsWith('/auth/account'));
    assert.equal(calls[1].method, 'DELETE');
    assert.equal(calls[1].auth, 'Bearer jwt-activo');
  });

  test('taskApi.update envía PATCH /tasks/:id con title, estimatedPomodoros y projectId', async () => {
    globalThis.localStorage.setItem('token', 'jwt-activo');
    let calledUrl = '';
    let calledOptions = null;

    globalThis.fetch = async (url, options) => {
      calledUrl = url;
      calledOptions = options;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          status: 'ok',
          data: {
            id: 15,
            title: 'Editada',
            estimatedPomodoros: 4,
            project: { id: 3, name: 'Trabajo' },
          },
        }),
      };
    };

    const updated = await taskApi.update(15, {
      title: 'Editada',
      estimatedPomodoros: 4,
      projectId: 3,
    });

    assert.ok(calledUrl.endsWith('/tasks/15'));
    assert.equal(calledOptions.method, 'PATCH');
    assert.deepEqual(JSON.parse(calledOptions.body), {
      title: 'Editada',
      estimatedPomodoros: 4,
      projectId: 3,
    });
    assert.equal(updated.title, 'Editada');
    assert.equal(updated.estimatedPomodoros, 4);
    assert.equal(updated.project.id, 3);
  });

  test('taskApi.create envía POST /tasks con el projectId', async () => {
    globalThis.localStorage.setItem('token', 'jwt-activo');
    let calledUrl = '';
    let calledOptions = null;

    globalThis.fetch = async (url, options) => {
      calledUrl = url;
      calledOptions = options;
      return {
        ok: true,
        status: 201,
        json: async () => ({
          status: 'ok',
          data: { id: 1, title: 'Leer', project: { id: 3, name: 'Trabajo' } },
        }),
      };
    };

    const created = await taskApi.create({ title: 'Leer', projectId: 3 });

    assert.ok(calledUrl.endsWith('/tasks'));
    assert.equal(calledOptions.method, 'POST');
    assert.deepEqual(JSON.parse(calledOptions.body), { title: 'Leer', projectId: 3 });
    assert.equal(created.project.id, 3);
  });

  test('taskApi.list y taskApi.remove usan la ruta y el método correctos', async () => {
    const calls = [];

    globalThis.fetch = async (url, options = {}) => {
      calls.push({ url, method: options.method ?? 'GET' });
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', data: [] }),
      };
    };

    await taskApi.list();
    await taskApi.remove(9);

    assert.ok(calls[0].url.endsWith('/tasks'));
    assert.equal(calls[0].method, 'GET');
    assert.ok(calls[1].url.endsWith('/tasks/9/softDelete'));
    assert.equal(calls[1].method, 'PATCH');
  });
});

describe('projectApi', () => {
  test('usa las rutas y métodos correctos para listar, crear, renombrar y archivar', async () => {
    globalThis.localStorage.setItem('token', 'jwt-activo');
    const calls = [];

    globalThis.fetch = async (url, options = {}) => {
      calls.push({
        url,
        method: options.method ?? 'GET',
        body: options.body,
        auth: options.headers?.Authorization,
      });
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', data: [] }),
      };
    };

    await projectApi.list();
    await projectApi.create({ name: 'Trabajo' });
    await projectApi.update(4, { name: 'Cliente' });
    await projectApi.remove(4);

    assert.equal(calls.length, 4);
    assert.ok(calls[0].url.endsWith('/projects'));
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].auth, 'Bearer jwt-activo');

    assert.ok(calls[1].url.endsWith('/projects'));
    assert.equal(calls[1].method, 'POST');
    assert.deepEqual(JSON.parse(calls[1].body), { name: 'Trabajo' });

    assert.ok(calls[2].url.endsWith('/projects/4'));
    assert.equal(calls[2].method, 'PATCH');
    assert.deepEqual(JSON.parse(calls[2].body), { name: 'Cliente' });

    assert.ok(calls[3].url.endsWith('/projects/4'));
    assert.equal(calls[3].method, 'DELETE');
  });
});

describe('reportApi', () => {
  test('pide el resumen con rango y desplazamiento en la ruta', async () => {
    globalThis.localStorage.setItem('token', 'jwt-activo');
    let calledUrl = '';
    let calledOptions = null;

    globalThis.fetch = async (url, options = {}) => {
      calledUrl = url;
      calledOptions = options;
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', data: { totals: {} } }),
      };
    };

    const summary = await reportApi.getSummary({ range: 'month', offset: -1 });

    assert.ok(
      calledUrl.endsWith('/reports/summary?range=month&offset=-1')
    );
    assert.equal(calledOptions.method ?? 'GET', 'GET');
    assert.equal(calledOptions.headers.Authorization, 'Bearer jwt-activo');
    assert.equal(calledOptions.headers['X-Time-Zone'] != null, true);
    assert.deepEqual(summary, { totals: {} });
  });
});

describe('sessionApi', () => {
  test('usa las rutas y métodos correctos para estado, inicio y acciones', async () => {
    globalThis.localStorage.setItem('token', 'jwt-activo');
    const calls = [];

    globalThis.fetch = async (url, options = {}) => {
      calls.push({
        url,
        method: options.method ?? 'GET',
        body: options.body,
        headers: options.headers,
      });
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', data: [] }),
      };
    };

    await sessionApi.getState();
    await sessionApi.start({ sessionType: 'pomodoro', taskId: 3 });
    await sessionApi.pause(7);
    await sessionApi.resume(7);
    await sessionApi.complete(7);
    await sessionApi.skip(7);
    await sessionApi.cancel(7);

    assert.equal(calls.length, 7);
    assert.ok(calls[0].url.endsWith('/sessions/state'));
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].headers['X-Time-Zone'] != null, true);

    assert.ok(calls[1].url.endsWith('/sessions'));
    assert.equal(calls[1].method, 'POST');
    assert.deepEqual(JSON.parse(calls[1].body), {
      sessionType: 'pomodoro',
      taskId: 3,
    });

    const actions = ['pause', 'resume', 'complete', 'skip', 'cancel'];
    actions.forEach((action, index) => {
      const call = calls[index + 2];
      assert.ok(call.url.endsWith(`/sessions/7/${action}`));
      assert.equal(call.method, 'PATCH');
    });
  });
});
