// Pruebas del servicio de reportes: periodos, totales, racha y agrupación
import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import reportRepository from '../src/modules/reports/report_repository';
import { reportService, ReportError } from '../src/modules/reports';

// Guarda los métodos reales para restaurarlos después de cada prueba
const originalReportRepository = { ...reportRepository };

// Fecha fija para que los periodos no dependan del día real
const NOW = new Date('2026-12-02T12:00:00.000Z');

// Argumentos capturados de las consultas simuladas
let aggregateArguments: unknown[] | null = null;
let daysArguments: unknown[] | null = null;

beforeEach(() => {
  aggregateArguments = null;
  daysArguments = null;
  reportRepository.findCompletedPomodoros = async (...args) => {
    aggregateArguments = args;
    return [];
  };
  reportRepository.findCompletedPomodoroDays = async (...args) => {
    daysArguments = args;
    return [];
  };
});

afterEach(() => {
  Object.assign(reportRepository, originalReportRepository);
});

// Comprueba que el error sea un ReportError con el código HTTP esperado
const isReportErrorWithStatus = (statusCode: number) => (error: unknown) =>
  error instanceof ReportError && error.statusCode === statusCode;

describe('periodos del reporte', () => {
  test('la semana actual empieza el lunes y tiene siete días', async () => {
    const report = await reportService.getSummary(1, {}, NOW);

    assert.deepEqual(report.period, {
      range: 'week',
      offset: 0,
      timeZone: 'UTC',
      startDate: '2026-11-30',
      endDate: '2026-12-07',
    });
    assert.equal(report.buckets.length, 7);
    assert.equal(report.buckets[0].startDate, '2026-11-30');
    assert.equal(report.buckets[6].startDate, '2026-12-06');
  });

  test('un desplazamiento negativo mueve la semana al pasado', async () => {
    const report = await reportService.getSummary(1, { offset: '-1' }, NOW);

    assert.equal(report.period.startDate, '2026-11-23');
    assert.equal(report.period.endDate, '2026-11-30');
  });

  test('el mes se agrupa por semanas que tocan el mes', async () => {
    const report = await reportService.getSummary(1, { range: 'month' }, NOW);

    assert.equal(report.period.startDate, '2026-12-01');
    assert.equal(report.period.endDate, '2027-01-01');
    assert.deepEqual(
      report.buckets.map((bucket) => bucket.startDate),
      ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']
    );
  });

  test('el año se agrupa por meses', async () => {
    const report = await reportService.getSummary(1, { range: 'year' }, NOW);

    assert.equal(report.period.startDate, '2026-01-01');
    assert.equal(report.period.endDate, '2027-01-01');
    assert.equal(report.buckets.length, 12);
    assert.equal(report.buckets[0].startDate, '2026-01-01');
    assert.equal(report.buckets[11].startDate, '2026-12-01');
  });

  test('los cinco años incluyen el año actual y los cuatro anteriores', async () => {
    const report = await reportService.getSummary(1, { range: 'five_years' }, NOW);

    assert.equal(report.period.startDate, '2022-01-01');
    assert.equal(report.period.endDate, '2027-01-01');
    assert.deepEqual(
      report.buckets.map((bucket) => bucket.startDate),
      ['2022-01-01', '2023-01-01', '2024-01-01', '2025-01-01', '2026-01-01']
    );
  });

  test('usa la fecha local del navegador para calcular el periodo', async () => {
    // En Tokio ya es 1 de enero de 2027
    const lateNow = new Date('2026-12-31T20:00:00.000Z');
    const report = await reportService.getSummary(1, { range: 'year', timeZone: 'Asia/Tokyo' }, lateNow);

    assert.equal(report.period.startDate, '2027-01-01');
    assert.equal(report.period.endDate, '2028-01-01');
  });

  test('una zona horaria inválida cae en UTC', async () => {
    const report = await reportService.getSummary(1, { timeZone: 'Zona/Inventada' }, NOW);

    assert.equal(report.period.timeZone, 'UTC');
  });

  test('rechaza un rango desconocido con 400', async () => {
    await assert.rejects(
      reportService.getSummary(1, { range: 'decade' }, NOW),
      isReportErrorWithStatus(400)
    );
  });

  test('rechaza un desplazamiento que no es entero con 400', async () => {
    await assert.rejects(
      reportService.getSummary(1, { offset: '1.5' }, NOW),
      isReportErrorWithStatus(400)
    );
    await assert.rejects(
      reportService.getSummary(1, { offset: 'abc' }, NOW),
      isReportErrorWithStatus(400)
    );
  });

  test('rechaza un usuario inválido con 400', async () => {
    await assert.rejects(reportService.getSummary(0, {}, NOW), isReportErrorWithStatus(400));
  });
});

describe('totales y agrupación del reporte', () => {
  beforeEach(() => {
    reportRepository.findCompletedPomodoros = async (...args) => {
      aggregateArguments = args;
      return [
        { bucket_start: '2026-11-30', project_id: '3', project_name: 'Trabajo', pomodoros: 2, focus_seconds: 3600 },
        { bucket_start: '2026-11-30', project_id: null, project_name: null, pomodoros: 1, focus_seconds: 1800 },
        { bucket_start: '2026-12-02', project_id: '3', project_name: 'Trabajo', pomodoros: 1, focus_seconds: 1800 },
      ];
    };
    reportRepository.findCompletedPomodoroDays = async (...args) => {
      daysArguments = args;
      return [
        '2026-12-02',
        '2026-12-01',
        '2026-11-30',
        '2026-11-28',
      ];
    };
  });

  test('suma pomodoros, segundos y proyectos dentro del periodo', async () => {
    const report = await reportService.getSummary(1, {}, NOW);

    assert.deepEqual(report.totals, {
      pomodoros: 4,
      focusSeconds: 7200,
      daysAccessed: 3,
      currentStreak: 3,
    });
    assert.deepEqual(report.projects, [
      { projectId: 3, projectName: 'Trabajo', pomodoros: 3, focusSeconds: 5400 },
      { projectId: null, projectName: 'Sin proyecto', pomodoros: 1, focusSeconds: 1800 },
    ]);
  });

  test('rellena con cero los intervalos sin actividad', async () => {
    const report = await reportService.getSummary(1, {}, NOW);

    assert.equal(report.buckets.length, 7);
    assert.equal(report.buckets[0].pomodoros, 3);
    assert.equal(report.buckets[2].pomodoros, 1);
    assert.equal(report.buckets[1].pomodoros, 0);
    assert.equal(report.buckets[0].projects.length, 2);
  });

  test('no cuenta días de actividad fuera del periodo', async () => {
    const report = await reportService.getSummary(1, {}, NOW);

    // El 28 de noviembre queda fuera de la semana actual
    assert.equal(report.totals.daysAccessed, 3);
  });

  test('pregunta al repositorio con el intervalo y los límites correctos', async () => {
    await reportService.getSummary(1, {}, NOW);

    assert.deepEqual(aggregateArguments, [
      1,
      'UTC',
      'day',
      '2026-11-30',
      '2026-12-07',
    ]);
    assert.deepEqual(daysArguments, [1, 'UTC']);
  });
});

describe('racha actual', () => {
  const runWithDays = async (days: string[]) => {
    reportRepository.findCompletedPomodoroDays = async () => days;
    const report = await reportService.getSummary(1, {}, NOW);
    return report.totals.currentStreak;
  };

  test('cuenta los días consecutivos que terminan hoy', async () => {
    assert.equal(await runWithDays(['2026-12-02', '2026-12-01', '2026-12-02']), 2);
  });

  test('cuenta la racha si el último día fue ayer', async () => {
    assert.equal(await runWithDays(['2026-12-01', '2026-11-30']), 2);
  });

  test('devuelve cero si el último día fue antes de ayer', async () => {
    assert.equal(await runWithDays(['2026-11-30', '2026-11-29']), 0);
  });

  test('devuelve cero sin días registrados', async () => {
    assert.equal(await runWithDays([]), 0);
  });
});
