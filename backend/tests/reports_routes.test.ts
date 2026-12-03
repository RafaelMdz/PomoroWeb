// Pruebas de los endpoints de reportes: protección JWT, consulta y errores
import { after, afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { reportService, ReportError, ReportSummary } from '../src/modules/reports';

// Servidores abiertos por estas pruebas, para cerrarlos al final
const openServers: Server[] = [];

// Guarda el método real del servicio para restaurarlo después de cada prueba
const originalGetSummary = reportService.getSummary;

afterEach(() => {
  reportService.getSummary = originalGetSummary;
});

after(async () => {
  await Promise.all(
    openServers.map(
      (server) => new Promise<void>((resolve) => server.close(() => resolve()))
    )
  );
});

// Levanta la aplicación en un puerto libre y devuelve su dirección
const startTestServer = async (): Promise<string> => {
  const server = createApp(async () => true).listen(0);
  openServers.push(server);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return `http://localhost:${port}`;
};

// Construye los encabezados con un token JWT válido para el userId indicado
const buildAuthHeaders = (userId = 1): Record<string, string> => {
  const token = jwt.sign(
    { userId, email: 'ana@correo.com', username: 'ana_dev' },
    env.jwt.secret,
    { expiresIn: '1h' }
  );
  return { Authorization: `Bearer ${token}` };
};

// Reporte de ejemplo para devolver en las pruebas simuladas
const buildFakeReport = (): ReportSummary => ({
  period: {
    range: 'week',
    offset: 0,
    timeZone: 'UTC',
    startDate: '2026-11-30',
    endDate: '2026-12-07',
  },
  totals: { pomodoros: 4, focusSeconds: 7200, daysAccessed: 3, currentStreak: 3 },
  projects: [
    { projectId: 3, projectName: 'Trabajo', pomodoros: 4, focusSeconds: 7200 },
  ],
  buckets: [
    {
      startDate: '2026-11-30',
      pomodoros: 4,
      focusSeconds: 7200,
      projects: [
        { projectId: 3, projectName: 'Trabajo', pomodoros: 4, focusSeconds: 7200 },
      ],
    },
  ],
});

describe('protección JWT en /api/reports', () => {
  test('GET /api/reports/summary sin token responde 401', async () => {
    const baseUrl = await startTestServer();
    const response = await fetch(`${baseUrl}/api/reports/summary`);
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.statusCode, 401);
  });
});

describe('consulta del reporte', () => {
  test('devuelve el resumen del usuario autenticado', async () => {
    reportService.getSummary = async () => buildFakeReport();
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/reports/summary?range=month&offset=-1`, {
      headers: { ...buildAuthHeaders(7), 'X-Time-Zone': 'America/Bogota' },
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.status, 'ok');
    assert.deepEqual(body.data, buildFakeReport());
  });

  test('pasa el usuario, el rango, el desplazamiento y la zona horaria al servicio', async () => {
    let receivedUserId: number | null = null;
    let receivedInput: unknown = null;

    reportService.getSummary = async (userId, input) => {
      receivedUserId = userId;
      receivedInput = input;
      return buildFakeReport();
    };
    const baseUrl = await startTestServer();

    await fetch(`${baseUrl}/api/reports/summary?range=year&offset=2`, {
      headers: { ...buildAuthHeaders(9), 'X-Time-Zone': 'Europe/Madrid' },
    });

    assert.equal(receivedUserId, 9);
    assert.deepEqual(receivedInput, {
      range: 'year',
      offset: '2',
      timeZone: 'Europe/Madrid',
    });
  });

  test('responde 400 cuando el rango no es válido', async () => {
    reportService.getSummary = async () => {
      throw new ReportError(400, 'El rango del reporte no es válido');
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/reports/summary?range=decade`, {
      headers: buildAuthHeaders(),
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.message, 'El rango del reporte no es válido');
  });
});
