// Pruebas de la Spec 001: estado del sistema, errores y verificación de base de datos
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import express, { Application } from 'express';
import type { Server } from 'node:http';
import {
  buildHealthSuccessResponse,
  buildErrorResponse,
  classifyError,
  withTimeout,
} from '../src/shared/utils/http_response';
import { errorMiddleware, notFoundMiddleware } from '../src/shared/middlewares/error_middleware';
import { checkDbConnectionWithTimeout } from '../src/config/db';
import { createApp } from '../src/app';

// Lista de servidores de prueba abiertos, para cerrarlos al final
const openServers: Server[] = [];

// Levanta una aplicación de prueba en un puerto libre y devuelve su dirección
const startTestServer = async (app: Application): Promise<string> => {
  const server = app.listen(0);
  openServers.push(server);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return `http://localhost:${port}`;
};

// Al terminar todas las pruebas, cierra los servidores abiertos
after(async () => {
  await Promise.all(
    openServers.map((server) => new Promise<void>((resolve) => server.close(() => resolve())))
  );
});

test('buildHealthSuccessResponse devuelve estado ok con la fecha indicada', () => {
  const fixedDate = new Date('2026-11-26T12:00:00.000Z');

  const body = buildHealthSuccessResponse(fixedDate);

  assert.deepEqual(body, {
    status: 'ok',
    message: 'Servicio disponible',
    timestamp: '2026-11-26T12:00:00.000Z',
  });
});

test('buildErrorResponse solo incluye statusCode, error y message', () => {
  const body = buildErrorResponse(404, 'Recurso no encontrado');

  assert.deepEqual(body, {
    statusCode: 404,
    error: true,
    message: 'Recurso no encontrado',
  });
});

test('classifyError clasifica un JSON mal formado como 400', () => {
  const parseError = Object.assign(new SyntaxError('Unexpected token'), {
    type: 'entity.parse.failed',
  });

  assert.deepEqual(classifyError(parseError), {
    statusCode: 400,
    message: 'Formato de solicitud inválido',
  });
});

test('classifyError clasifica un cuerpo demasiado grande como 413', () => {
  const tooLargeError = Object.assign(new Error('request entity too large'), {
    type: 'entity.too.large',
  });

  assert.deepEqual(classifyError(tooLargeError), {
    statusCode: 413,
    message: 'La solicitud es demasiado grande',
  });
});

test('classifyError clasifica cualquier otro error como 500 sin filtrar detalles', () => {
  const result = classifyError(new Error('detalle secreto de SQL'));

  assert.deepEqual(result, {
    statusCode: 500,
    message: 'Error interno del servidor',
  });
  assert.ok(!JSON.stringify(result).includes('secreto'));
});

test('withTimeout devuelve el resultado si la promesa termina a tiempo', async () => {
  const result = await withTimeout(Promise.resolve(true), 1000);

  assert.equal(result, true);
});

test('withTimeout rechaza cuando la promesa tarda más que el límite', async () => {
  const slowOperation = new Promise((resolve) => setTimeout(() => resolve(true), 500));

  await assert.rejects(withTimeout(slowOperation, 50), /tiempo agotado/i);
});

// Pruebas de checkDbConnectionWithTimeout, sin necesitar una base de datos real
describe('verificación de base de datos', () => {
  test('devuelve true cuando la consulta responde dentro del límite', async () => {
    const result = await checkDbConnectionWithTimeout(1000, async () => ({ rows: [] }));

    assert.equal(result, true);
  });

  test('devuelve false cuando la consulta falla', async () => {
    const result = await checkDbConnectionWithTimeout(1000, async () => {
      throw new Error('conexión rechazada');
    });

    assert.equal(result, false);
  });

  test('devuelve false cuando la consulta excede el tiempo máximo de espera', async () => {
    const result = await checkDbConnectionWithTimeout(
      50,
      () => new Promise((resolve) => setTimeout(() => resolve({ rows: [] }), 500))
    );

    assert.equal(result, false);
  });
});

// Pruebas de los middlewares 404, 400 y 500 con una app de prueba
describe('middlewares de error', () => {
  test('ruta inexistente responde 404 con el cuerpo de error estándar', async () => {
    const app = express();
    app.use(notFoundMiddleware);
    app.use(errorMiddleware);
    const baseUrl = await startTestServer(app);

    const response = await fetch(`${baseUrl}/ruta-inexistente`);

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      statusCode: 404,
      error: true,
      message: 'Recurso no encontrado',
    });
  });

  test('JSON mal formado responde 400 con el cuerpo de error estándar', async () => {
    const app = express();
    app.use(express.json());
    app.post('/datos', (_req, res) => {
      res.status(200).json({ ok: true });
    });
    app.use(notFoundMiddleware);
    app.use(errorMiddleware);
    const baseUrl = await startTestServer(app);

    const response = await fetch(`${baseUrl}/datos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ json_invalido',
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      statusCode: 400,
      error: true,
      message: 'Formato de solicitud inválido',
    });
  });

  test('fallo inesperado responde 500 sin exponer detalles internos', async () => {
    const app = express();
    app.get('/boom', () => {
      throw new Error('detalle secreto de SQL');
    });
    app.use(notFoundMiddleware);
    app.use(errorMiddleware);
    const baseUrl = await startTestServer(app);

    const response = await fetch(`${baseUrl}/boom`);
    const text = await response.text();

    assert.equal(response.status, 500);
    assert.deepEqual(JSON.parse(text), {
      statusCode: 500,
      error: true,
      message: 'Error interno del servidor',
    });
    assert.ok(!text.includes('secreto'));
    assert.ok(!text.includes('stack'));
  });
});

// Pruebas del endpoint de salud con distintos resultados de la base de datos
describe('GET /api/health', () => {
  test('responde 200 con estado ok cuando la base de datos está disponible', async () => {
    const baseUrl = await startTestServer(createApp(async () => true));

    const response = await fetch(`${baseUrl}/api/health`);
    const body = (await response.json()) as { status: string; message: string; timestamp: string };

    assert.equal(response.status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.message, 'Servicio disponible');
    assert.ok(!Number.isNaN(Date.parse(body.timestamp)));
  });

  test('responde 503 cuando la base de datos no responde correctamente', async () => {
    const baseUrl = await startTestServer(createApp(async () => false));

    const response = await fetch(`${baseUrl}/api/health`);

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      statusCode: 503,
      error: true,
      message: 'Servicio no disponible',
    });
  });

  test('responde 503 cuando la verificación lanza un error', async () => {
    const baseUrl = await startTestServer(
      createApp(async () => {
        throw new Error('conexión rechazada');
      })
    );

    const response = await fetch(`${baseUrl}/api/health`);

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      statusCode: 503,
      error: true,
      message: 'Servicio no disponible',
    });
  });

  test('responde 503 cuando la verificación supera el tiempo máximo de espera', async () => {
    const slowChecker = () => new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 500));
    const baseUrl = await startTestServer(createApp(slowChecker, 50));

    const response = await fetch(`${baseUrl}/api/health`);

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      statusCode: 503,
      error: true,
      message: 'Servicio no disponible',
    });
  });
});
