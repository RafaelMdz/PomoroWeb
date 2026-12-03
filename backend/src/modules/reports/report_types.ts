// Tipos y errores del módulo de reportes
import { AppError } from '../../shared/utils/app_error';

// Rangos disponibles para el resumen
export type ReportRange = 'week' | 'month' | 'year' | 'five_years';

// Unidad con la que se agrupan los intervalos del gráfico
export type ReportBucketUnit = 'day' | 'week' | 'month' | 'year';

// Datos que llegan desde la petición HTTP, sin validar todavía
export interface ReportQueryInput {
  range?: unknown;
  offset?: unknown;
  timeZone?: unknown;
}

// Periodo calculado y listo para consultar
export interface ReportPeriod {
  range: ReportRange;
  offset: number;
  timeZone: string;
  startDate: string;
  endDate: string;
}

// Totales de un proyecto dentro del periodo
export interface ReportProjectTotals {
  projectId: number | null;
  projectName: string;
  pomodoros: number;
  focusSeconds: number;
}

// Intervalo del gráfico con sus totales
export interface ReportBucket {
  startDate: string;
  pomodoros: number;
  focusSeconds: number;
  projects: ReportProjectTotals[];
}

// Números principales del reporte
export interface ReportTotals {
  pomodoros: number;
  focusSeconds: number;
  daysAccessed: number;
  currentStreak: number;
}

// Respuesta completa del resumen
export interface ReportSummary {
  period: ReportPeriod;
  totals: ReportTotals;
  projects: ReportProjectTotals[];
  buckets: ReportBucket[];
}

// Fila agregada tal como la devuelve PostgreSQL (uso interno del módulo)
export interface ReportAggregateRow {
  bucket_start: string;
  project_id: string | null;
  project_name: string | null;
  pomodoros: number;
  focus_seconds: number;
}

// Error de negocio de reportes (por ejemplo, un rango desconocido)
export class ReportError extends AppError {
  constructor(statusCode: number, message: string) {
    super(statusCode, message);
    this.name = 'ReportError';
  }
}
