// Pruebas de los cálculos y formatos de la vista de reportes
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChartData,
  formatBucketLabel,
  getPeriodLabel,
  secondsToHours,
} from '../src/utils/report_view.js';

// Periodo de ejemplo para probar las etiquetas
const buildPeriod = (range, offset, startDate, endDate) => ({
  range,
  offset,
  timeZone: 'UTC',
  startDate,
  endDate,
});

describe('conversión de segundos a horas', () => {
  test('convierte segundos a horas con un decimal', () => {
    assert.equal(secondsToHours(0), 0);
    assert.equal(secondsToHours(1800), 0.5);
    assert.equal(secondsToHours(5400), 1.5);
    assert.equal(secondsToHours(7200), 2);
  });

  test('redondea a un decimal y tolera valores inválidos', () => {
    assert.equal(secondsToHours(1000), 0.3);
    assert.equal(secondsToHours(-100), 0);
    assert.equal(secondsToHours(Number.NaN), 0);
  });
});

describe('etiqueta del periodo', () => {
  test('usa textos claros para la semana actual y las cercanas', () => {
    assert.equal(
      getPeriodLabel(buildPeriod('week', 0, '2026-11-30', '2026-12-07')),
      'Esta semana'
    );
    assert.equal(
      getPeriodLabel(buildPeriod('week', -1, '2026-11-23', '2026-11-30')),
      'Semana anterior'
    );
    assert.equal(
      getPeriodLabel(buildPeriod('week', 1, '2026-12-07', '2026-12-14')),
      'Próxima semana'
    );
  });

  test('muestra la fecha cuando la semana está más lejos', () => {
    assert.equal(
      getPeriodLabel(buildPeriod('week', -2, '2026-11-16', '2026-11-23')),
      'Semana del 16 nov 2026'
    );
  });

  test('usa textos claros para el mes actual y los cercanos', () => {
    assert.equal(
      getPeriodLabel(buildPeriod('month', 0, '2026-12-01', '2027-01-01')),
      'Este mes'
    );
    assert.equal(
      getPeriodLabel(buildPeriod('month', -1, '2026-11-01', '2026-12-01')),
      'Mes anterior'
    );
    assert.equal(
      getPeriodLabel(buildPeriod('month', 1, '2027-01-01', '2027-02-01')),
      'Próximo mes'
    );
  });

  test('muestra el nombre del mes cuando está más lejos', () => {
    assert.equal(
      getPeriodLabel(buildPeriod('month', -2, '2026-10-01', '2026-11-01')),
      'octubre 2026'
    );
  });

  test('muestra el año y el bloque de cinco años', () => {
    assert.equal(getPeriodLabel(buildPeriod('year', 0, '2026-01-01', '2027-01-01')), '2026');
    assert.equal(
      getPeriodLabel(buildPeriod('year', -1, '2025-01-01', '2026-01-01')),
      '2025'
    );
    assert.equal(
      getPeriodLabel(buildPeriod('five_years', 0, '2022-01-01', '2027-01-01')),
      '2022 – 2026'
    );
  });
});

describe('etiqueta de cada intervalo', () => {
  test('usa el día de la semana en la vista semanal', () => {
    assert.equal(formatBucketLabel('2026-11-30', 'week'), 'lun 30');
    assert.equal(formatBucketLabel('2026-12-02', 'week'), 'mié 2');
  });

  test('usa día y mes en la vista mensual', () => {
    assert.equal(formatBucketLabel('2026-11-30', 'month'), '30 nov');
  });

  test('usa el mes en la vista anual y el año en la de cinco años', () => {
    assert.equal(formatBucketLabel('2026-01-01', 'year'), 'ene');
    assert.equal(formatBucketLabel('2026-12-01', 'year'), 'dic');
    assert.equal(formatBucketLabel('2022-01-01', 'five_years'), '2022');
  });
});

describe('datos del gráfico', () => {
  // Intervalos con dos proyectos y un hueco sin actividad
  const buckets = [
    {
      startDate: '2026-11-30',
      pomodoros: 3,
      focusSeconds: 5400,
      projects: [
        { projectId: 3, projectName: 'Trabajo', pomodoros: 2, focusSeconds: 3600 },
        { projectId: null, projectName: 'Sin proyecto', pomodoros: 1, focusSeconds: 1800 },
      ],
    },
    {
      startDate: '2026-12-01',
      pomodoros: 1,
      focusSeconds: 1800,
      projects: [
        { projectId: 3, projectName: 'Trabajo', pomodoros: 1, focusSeconds: 1800 },
      ],
    },
    {
      startDate: '2026-12-02',
      pomodoros: 0,
      focusSeconds: 0,
      projects: [],
    },
  ];

  test('crea una serie por proyecto con las horas de cada intervalo', () => {
    const chart = buildChartData(buckets, 'week');

    assert.deepEqual(chart.labels, ['lun 30', 'mar 1', 'mié 2']);
    assert.equal(chart.datasets.length, 2);

    const work = chart.datasets.find((dataset) => dataset.label === 'Trabajo');
    assert.deepEqual(work.data, [1, 0.5, 0]);

    const noProject = chart.datasets.find((dataset) => dataset.label === 'Sin proyecto');
    assert.deepEqual(noProject.data, [0.5, 0, 0]);
  });

  test('asigna un color distinto a cada proyecto', () => {
    const chart = buildChartData(buckets, 'week');

    assert.notEqual(chart.datasets[0].backgroundColor, chart.datasets[1].backgroundColor);
  });

  test('devuelve series vacías cuando no hay actividad', () => {
    const chart = buildChartData(
      [{ startDate: '2026-12-02', pomodoros: 0, focusSeconds: 0, projects: [] }],
      'week'
    );

    assert.deepEqual(chart.labels, ['mié 2']);
    assert.deepEqual(chart.datasets, []);
  });
});
