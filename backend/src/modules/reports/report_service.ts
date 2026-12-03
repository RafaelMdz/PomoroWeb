// Reglas de negocio y cálculo de periodos del módulo de reportes
import { normalizeTimeZone } from '../../shared/utils/time_zone';
import reportRepository from './report_repository';
import {
  ReportAggregateRow,
  ReportBucket,
  ReportBucketUnit,
  ReportError,
  ReportPeriod,
  ReportProjectTotals,
  ReportQueryInput,
  ReportRange,
  ReportSummary,
  ReportTotals,
} from './report_types';

// Unidades de agrupación del gráfico según el rango pedido
const RANGE_BUCKET_UNITS: Record<ReportRange, ReportBucketUnit> = {
  week: 'day',
  month: 'week',
  year: 'month',
  five_years: 'year',
};

// Rangos aceptados por el endpoint
const RANGE_VALUES: ReportRange[] = ['week', 'month', 'year', 'five_years'];

// Desplazamiento máximo permitido para navegar entre periodos
const MAX_OFFSET = 1000;

// Milisegundos de un día para mover fechas del calendario
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

// Revisa que el id del usuario sea un entero positivo
const assertValidUserId = (userId: number): void => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new ReportError(400, 'Identificador de usuario inválido');
  }
};

// Toma el rango recibido o usa la semana actual por defecto
const cleanRange = (value: unknown): ReportRange => {
  if (value === undefined || value === null || value === '') {
    return 'week';
  }
  if (typeof value !== 'string' || !RANGE_VALUES.includes(value as ReportRange)) {
    throw new ReportError(400, 'El rango del reporte no es válido');
  }
  return value as ReportRange;
};

// Toma el desplazamiento recibido y comprueba que sea un entero razonable
const cleanOffset = (value: unknown): number => {
  if (value === undefined || value === null || value === '') {
    return 0;
  }
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new ReportError(400, 'El desplazamiento del reporte no es válido');
  }

  const offset = Number(value);
  if (!Number.isInteger(offset) || Math.abs(offset) > MAX_OFFSET) {
    throw new ReportError(400, 'El desplazamiento del reporte no es válido');
  }
  return offset;
};

// Convierte una fecha del calendario a texto YYYY-MM-DD
const toCalendarDate = (date: Date): string => date.toISOString().slice(0, 10);

// Convierte un texto YYYY-MM-DD a una fecha de calendario en UTC
const parseCalendarDate = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

// Suma días a una fecha del calendario
const addDays = (value: string, days: number): string =>
  toCalendarDate(new Date(parseCalendarDate(value).getTime() + days * DAY_IN_MILLISECONDS));

// Suma meses a una fecha del calendario
const addMonths = (value: string, months: number): string => {
  const date = parseCalendarDate(value);
  return toCalendarDate(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1)));
};

// Suma años a una fecha del calendario
const addYears = (value: string, years: number): string => {
  const date = parseCalendarDate(value);
  return toCalendarDate(
    new Date(Date.UTC(date.getUTCFullYear() + years, date.getUTCMonth(), date.getUTCDate()))
  );
};

// Devuelve el día local del usuario según su zona horaria
const getLocalDate = (now: Date, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const values: Record<string, string> = {};
  parts.forEach((part) => {
    values[part.type] = part.value;
  });
  return `${values.year}-${values.month}-${values.day}`;
};

// Calcula el lunes de la semana de una fecha del calendario
const startOfWeek = (value: string): string => {
  const dayOfWeek = parseCalendarDate(value).getUTCDay();
  return addDays(value, -((dayOfWeek + 6) % 7));
};

// Calcula el rango y sus límites según el rango, el desplazamiento y el día local
const buildPeriod = (range: ReportRange, offset: number, today: string, timeZone: string): ReportPeriod => {
  if (range === 'week') {
    const startDate = addDays(startOfWeek(today), offset * 7);
    return { range, offset, timeZone, startDate, endDate: addDays(startDate, 7) };
  }

  if (range === 'month') {
    const startDate = addMonths(`${today.slice(0, 7)}-01`, offset);
    return { range, offset, timeZone, startDate, endDate: addMonths(startDate, 1) };
  }

  if (range === 'year') {
    const startYear = Number(today.slice(0, 4)) + offset;
    return {
      range,
      offset,
      timeZone,
      startDate: `${startYear}-01-01`,
      endDate: `${startYear + 1}-01-01`,
    };
  }

  // Los cinco años muestran el año actual y los cuatro anteriores
  const startYear = Number(today.slice(0, 4)) - 4 + offset * 5;
  return {
    range,
    offset,
    timeZone,
    startDate: `${startYear}-01-01`,
    endDate: `${startYear + 5}-01-01`,
  };
};

// Genera todas las fechas de inicio de los intervalos, incluidas las vacías
const buildBucketStarts = (unit: ReportBucketUnit, startDate: string, endDate: string): string[] => {
  const starts: string[] = [];
  let cursor = unit === 'week' ? startOfWeek(startDate) : startDate;

  while (cursor < endDate) {
    starts.push(cursor);
    if (unit === 'day') {
      cursor = addDays(cursor, 1);
    } else if (unit === 'week') {
      cursor = addDays(cursor, 7);
    } else if (unit === 'month') {
      cursor = addMonths(cursor, 1);
    } else {
      cursor = addYears(cursor, 1);
    }
  }

  return starts;
};

// Convierte una fila agregada en los totales de un proyecto
const mapRowToProject = (row: ReportAggregateRow): ReportProjectTotals => ({
  projectId: row.project_id ? Number(row.project_id) : null,
  projectName: row.project_name ?? 'Sin proyecto',
  pomodoros: row.pomodoros,
  focusSeconds: row.focus_seconds,
});

// Suma los totales de cada proyecto en todo el periodo
const sumProjectTotals = (rows: ReportAggregateRow[]): ReportProjectTotals[] => {
  const totals = new Map<string, ReportProjectTotals>();

  rows.forEach((row) => {
    const key = row.project_id ?? 'none';
    const current = totals.get(key);
    if (current) {
      current.pomodoros += row.pomodoros;
      current.focusSeconds += row.focus_seconds;
    } else {
      totals.set(key, mapRowToProject(row));
    }
  });

  return [...totals.values()].sort(
    (first, second) =>
      second.focusSeconds - first.focusSeconds ||
      first.projectName.localeCompare(second.projectName)
  );
};

// Rellena los intervalos del gráfico con las filas consultadas
const buildBuckets = (bucketStarts: string[], rows: ReportAggregateRow[]): ReportBucket[] => {
  const buckets = new Map<string, ReportBucket>(
    bucketStarts.map((startDate) => [
      startDate,
      { startDate, pomodoros: 0, focusSeconds: 0, projects: [] },
    ])
  );

  rows.forEach((row) => {
    const bucket = buckets.get(row.bucket_start);
    if (!bucket) {
      return;
    }
    bucket.pomodoros += row.pomodoros;
    bucket.focusSeconds += row.focus_seconds;
    bucket.projects.push(mapRowToProject(row));
  });

  buckets.forEach((bucket) => {
    bucket.projects.sort(
      (first, second) =>
        second.focusSeconds - first.focusSeconds ||
        first.projectName.localeCompare(second.projectName)
    );
  });

  return [...buckets.values()];
};

// Cuenta los días consecutivos con actividad, terminando hoy o ayer
const computeCurrentStreak = (days: string[], today: string): number => {
  if (days.length === 0) {
    return 0;
  }

  const yesterday = addDays(today, -1);
  let cursor = days[0] === today ? today : days[0] === yesterday ? yesterday : null;
  if (!cursor) {
    return 0;
  }

  let streak = 0;
  for (const day of days) {
    if (day === cursor) {
      streak += 1;
      cursor = addDays(cursor, -1);
    } else if (day < cursor) {
      break;
    }
  }
  return streak;
};

const reportService = {
  // Devuelve el resumen del periodo pedido por el usuario
  getSummary: async (
    userId: number,
    input: ReportQueryInput = {},
    now: Date = new Date()
  ): Promise<ReportSummary> => {
    assertValidUserId(userId);

    const range = cleanRange(input.range);
    const offset = cleanOffset(input.offset);
    const timeZone = normalizeTimeZone(input.timeZone);
    const today = getLocalDate(now, timeZone);
    const period = buildPeriod(range, offset, today, timeZone);
    const bucketUnit = RANGE_BUCKET_UNITS[range];

    const [rows, days] = await Promise.all([
      reportRepository.findCompletedPomodoros(
        userId,
        timeZone,
        bucketUnit,
        period.startDate,
        period.endDate
      ),
      reportRepository.findCompletedPomodoroDays(userId, timeZone),
    ]);

    const totals = rows.reduce<Omit<ReportTotals, 'daysAccessed' | 'currentStreak'>>(
      (accumulator, row) => ({
        pomodoros: accumulator.pomodoros + row.pomodoros,
        focusSeconds: accumulator.focusSeconds + row.focus_seconds,
      }),
      { pomodoros: 0, focusSeconds: 0 }
    );

    // Solo cuentan los días que caen dentro del periodo consultado
    const daysInPeriod = days.filter(
      (day) => day >= period.startDate && day < period.endDate
    );

    return {
      period,
      totals: {
        ...totals,
        daysAccessed: daysInPeriod.length,
        currentStreak: computeCurrentStreak(days, today),
      },
      projects: sumProjectTotals(rows),
      buckets: buildBuckets(
        buildBucketStarts(bucketUnit, period.startDate, period.endDate),
        rows
      ),
    };
  },
};

export default reportService;
