// Interfaz pública del módulo reports: lo único que otros módulos pueden importar
export { default as reportService } from './report_service';
export { default as reportRouter } from './report_router';
export { ReportError } from './report_types';
export type {
  ReportRange,
  ReportPeriod,
  ReportProjectTotals,
  ReportBucket,
  ReportTotals,
  ReportSummary,
  ReportQueryInput,
} from './report_types';
