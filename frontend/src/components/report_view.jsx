// Ventana con el resumen de actividad y el gráfico de horas por periodo
import { useEffect, useRef, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { reportApi } from '../services/api.js';
import {
  buildChartData,
  getPeriodLabel,
  secondsToHours,
} from '../utils/report_view.js';

// Registra solo las piezas de Chart.js que usa el gráfico de barras
ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

// Rangos disponibles en el selector
const REPORT_RANGES = [
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'year', label: 'Año' },
  { value: 'five_years', label: '5 años' },
];

// Opciones del gráfico con colores legibles sobre el fondo de vidrio
const CHART_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'top',
      labels: { color: 'rgba(255, 255, 255, 0.85)', boxWidth: 12 },
    },
    tooltip: {
      callbacks: {
        label: (context) => `${context.dataset.label}: ${context.parsed.y} h`,
      },
    },
  },
  scales: {
    x: {
      stacked: true,
      ticks: { color: 'rgba(255, 255, 255, 0.75)' },
      grid: { display: false },
    },
    y: {
      stacked: true,
      beginAtZero: true,
      ticks: { color: 'rgba(255, 255, 255, 0.75)' },
      grid: { color: 'rgba(255, 255, 255, 0.15)' },
    },
  },
};

const ReportView = ({ onClose, onUnauthorized }) => {
  const [range, setRange] = useState('week');
  const [offset, setOffset] = useState(0);
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Referencia para no repetir la consulta si cambia la función de sesión
  const onUnauthorizedRef = useRef(onUnauthorized);
  onUnauthorizedRef.current = onUnauthorized;

  // Carga el resumen cada vez que cambia el periodo
  useEffect(() => {
    let isActive = true;
    setIsLoading(true);
    setErrorMessage('');

    reportApi
      .getSummary({ range, offset })
      .then((summary) => {
        if (isActive) {
          setReport(summary);
        }
      })
      .catch((error) => {
        if (!isActive) {
          return;
        }
        if (error.statusCode === 401) {
          onUnauthorizedRef.current();
          return;
        }
        setReport(null);
        setErrorMessage(error.message || 'No se pudo cargar el reporte');
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [range, offset]);

  // Cierra la ventana con la tecla Escape
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Cierra la ventana al hacer clic fuera de la tarjeta
  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  // Cambia el rango y vuelve al periodo actual
  const selectRange = (nextRange) => {
    setRange(nextRange);
    setOffset(0);
  };

  const chartData = report ? buildChartData(report.buckets, report.period.range) : null;
  const hasActivity = Boolean(report && report.totals.pomodoros > 0);

  return (
    <div className="modal-backdrop-custom" role="presentation" onMouseDown={handleBackdropClick}>
      <section
        className="glass-card report-view"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-view-title"
      >
        <div className="report-view__header">
          <h2 id="report-view-title" className="tasks-title">Reporte</h2>
          <button
            type="button"
            className="task-icon-button"
            aria-label="Cerrar reporte"
            onClick={onClose}
          >
            <i className="bi bi-x-lg"></i>
          </button>
        </div>

        <div className="report-tabs" role="tablist" aria-label="Secciones del reporte">
          <button type="button" className="report-tab active" role="tab" aria-selected="true">
            Resumen
          </button>
          <button
            type="button"
            className="report-tab"
            role="tab"
            aria-selected="false"
            disabled
            title="Disponible próximamente"
          >
            Detalle
          </button>
        </div>

        {errorMessage && <p className="task-error" role="alert">{errorMessage}</p>}

        {isLoading ? (
          <p className="report-status">Cargando reporte...</p>
        ) : report ? (
          <>
            <div className="report-cards">
              <article className="report-card">
                <i className="bi bi-clock"></i>
                <strong>{secondsToHours(report.totals.focusSeconds)}</strong>
                <span>horas enfocadas</span>
              </article>
              <article className="report-card">
                <i className="bi bi-calendar3"></i>
                <strong>{report.totals.daysAccessed}</strong>
                <span>días con actividad</span>
              </article>
              <article className="report-card">
                <i className="bi bi-fire"></i>
                <strong>{report.totals.currentStreak}</strong>
                <span>racha actual</span>
              </article>
            </div>

            <div className="report-range-tabs" role="group" aria-label="Periodo del reporte">
              {REPORT_RANGES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`report-range ${range === option.value ? 'active' : ''}`}
                  aria-pressed={range === option.value}
                  onClick={() => selectRange(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="report-period">
              <button
                type="button"
                className="report-period__arrow"
                aria-label="Periodo anterior"
                onClick={() => setOffset((current) => current - 1)}
              >
                <i className="bi bi-chevron-left"></i>
              </button>
              <span>{getPeriodLabel(report.period)}</span>
              <button
                type="button"
                className="report-period__arrow"
                aria-label="Periodo siguiente"
                onClick={() => setOffset((current) => Math.min(0, current + 1))}
                disabled={offset >= 0}
              >
                <i className="bi bi-chevron-right"></i>
              </button>
            </div>

            {hasActivity ? (
              <div className="report-chart">
                <Bar data={chartData} options={CHART_OPTIONS} />
              </div>
            ) : (
              <p className="report-status">
                Aún no hay pomodoros completados en este periodo.
              </p>
            )}
          </>
        ) : null}
      </section>
    </div>
  );
};

export default ReportView;
