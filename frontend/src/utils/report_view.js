// Cálculos y formatos de la vista de reportes
const WEEKDAY_NAMES = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

const MONTH_NAMES_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const MONTH_NAMES_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

// Colores de las series por proyecto
const PROJECT_COLORS = [
  '#c0504d',
  '#2f9a8c',
  '#4a7cc4',
  '#d9a13b',
  '#9b59b6',
  '#7f8c8d',
];

// Convierte una fecha YYYY-MM-DD a un objeto de calendario en UTC
const parseCalendarDate = (value) => new Date(`${value}T00:00:00.000Z`);

// Convierte segundos a horas con un decimal para la interfaz
export const secondsToHours = (seconds) => {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 0;
  }
  return Number((seconds / 3600).toFixed(1));
};

// Devuelve la etiqueta del periodo que se está viendo
export const getPeriodLabel = (period) => {
  const start = parseCalendarDate(period.startDate);
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth();
  const day = start.getUTCDate();

  if (period.range === 'week') {
    if (period.offset === 0) {
      return 'Esta semana';
    }
    if (period.offset === -1) {
      return 'Semana anterior';
    }
    if (period.offset === 1) {
      return 'Próxima semana';
    }
    return `Semana del ${day} ${MONTH_NAMES_SHORT[month]} ${year}`;
  }

  if (period.range === 'month') {
    if (period.offset === 0) {
      return 'Este mes';
    }
    if (period.offset === -1) {
      return 'Mes anterior';
    }
    if (period.offset === 1) {
      return 'Próximo mes';
    }
    return `${MONTH_NAMES_LONG[month]} ${year}`;
  }

  if (period.range === 'year') {
    return String(year);
  }

  // Los cinco años terminan el año anterior a la fecha de fin
  const endYear = Number(period.endDate.slice(0, 4)) - 1;
  return `${year} – ${endYear}`;
};

// Devuelve la etiqueta corta de un intervalo del gráfico
export const formatBucketLabel = (startDate, range) => {
  const date = parseCalendarDate(startDate);
  const month = date.getUTCMonth();

  if (range === 'week') {
    return `${WEEKDAY_NAMES[date.getUTCDay()]} ${date.getUTCDate()}`;
  }
  if (range === 'month') {
    return `${date.getUTCDate()} ${MONTH_NAMES_SHORT[month]}`;
  }
  if (range === 'year') {
    return MONTH_NAMES_SHORT[month];
  }
  return String(date.getUTCFullYear());
};

// Convierte los intervalos del backend en datos para Chart.js
export const buildChartData = (buckets, range) => {
  const projectNames = new Map();

  buckets.forEach((bucket) => {
    bucket.projects.forEach((project) => {
      const key = project.projectId ?? 'none';
      if (!projectNames.has(key)) {
        projectNames.set(key, project.projectName);
      }
    });
  });

  const datasets = [...projectNames.entries()].map(([key, projectName], index) => ({
    label: projectName,
    data: buckets.map((bucket) => {
      const project = bucket.projects.find(
        (item) => (item.projectId ?? 'none') === key
      );
      return secondsToHours(project?.focusSeconds ?? 0);
    }),
    backgroundColor: PROJECT_COLORS[index % PROJECT_COLORS.length],
  }));

  return {
    labels: buckets.map((bucket) => formatBucketLabel(bucket.startDate, range)),
    datasets,
  };
};
