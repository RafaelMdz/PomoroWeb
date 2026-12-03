// Consultas SQL de reportes sobre las sesiones completadas del usuario
import { pool } from '../../config/db';
import type {
  ReportAggregateRow,
  ReportBucketUnit,
} from './report_types';

const reportRepository = {
  // Agrupa los pomodoros completados por intervalo y proyecto dentro del periodo
  findCompletedPomodoros: async (
    userId: number,
    timeZone: string,
    bucketUnit: ReportBucketUnit,
    startDate: string,
    endDate: string
  ): Promise<ReportAggregateRow[]> => {
    const result = await pool.query<ReportAggregateRow>(
      `SELECT
         to_char(date_trunc($3::text, session.ended_at AT TIME ZONE $2), 'YYYY-MM-DD') AS bucket_start,
         session.project_id,
         project.name AS project_name,
         COUNT(*)::int AS pomodoros,
         COALESCE(SUM(session.planned_seconds), 0)::int AS focus_seconds
       FROM focus_session AS session
       LEFT JOIN project ON project.id = session.project_id
       WHERE session.user_id = $1
         AND session.session_type = 'pomodoro'
         AND session.status = 'completed'
         AND session.ended_at >= ($4::timestamp AT TIME ZONE $2)
         AND session.ended_at < ($5::timestamp AT TIME ZONE $2)
       GROUP BY bucket_start, session.project_id, project.name
       ORDER BY bucket_start, project.name NULLS FIRST`,
      [userId, timeZone, bucketUnit, startDate, endDate]
    );
    return result.rows;
  },

  // Devuelve los días con algún pomodoro completado, del más reciente al más antiguo
  findCompletedPomodoroDays: async (
    userId: number,
    timeZone: string
  ): Promise<string[]> => {
    const result = await pool.query<{ day: string }>(
      `SELECT DISTINCT (session.ended_at AT TIME ZONE $2)::date::text AS day
       FROM focus_session AS session
       WHERE session.user_id = $1
         AND session.session_type = 'pomodoro'
         AND session.status = 'completed'
       ORDER BY day DESC`,
      [userId, timeZone]
    );
    return result.rows.map((row) => row.day);
  },
};

export default reportRepository;
