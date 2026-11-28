// Prueba de carga simple, sin dependencias: mide solicitudes por segundo contra una URL.
// Uso: npm run loadtest (el servidor debe estar encendido)
// Variables: LOAD_TEST_URL, LOAD_TEST_CONCURRENCY, LOAD_TEST_DURATION_SECONDS

// Valores por defecto: endpoint de salud, 100 peticiones a la vez durante 10 segundos
const DEFAULT_URL = 'http://localhost:4000/api/health';
const DEFAULT_CONCURRENCY = 100;
const DEFAULT_DURATION_SECONDS = 10;

// Lee un entero positivo de las variables de entorno, o usa el valor por defecto
const readPositiveInteger = (name: string, fallback: number): number => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

const url = process.env.LOAD_TEST_URL || DEFAULT_URL;
const concurrency = readPositiveInteger('LOAD_TEST_CONCURRENCY', DEFAULT_CONCURRENCY);
const durationSeconds = readPositiveInteger('LOAD_TEST_DURATION_SECONDS', DEFAULT_DURATION_SECONDS);

// Estadísticas compartidas por todos los workers
const stats = {
  total: 0,
  failed: 0,
  latencies: [] as number[],
};

// Envía peticiones hasta que se cumpla el tiempo límite
const runWorker = async (deadline: number): Promise<void> => {
  while (Date.now() < deadline) {
    const startedAt = performance.now();
    try {
      const response = await fetch(url);
      // Se consume el cuerpo para liberar la conexión
      await response.arrayBuffer();
      if (!response.ok) {
        stats.failed += 1;
      }
    } catch {
      stats.failed += 1;
    }
    stats.latencies.push(performance.now() - startedAt);
    stats.total += 1;
  }
};

// Calcula un percentil sobre las latencias medidas
const percentile = (values: number[], ratio: number): number => {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.floor(sorted.length * ratio));
  return sorted[index];
};

const main = async (): Promise<void> => {
  console.log(`Load test target: ${url}`);
  console.log(`Concurrency: ${concurrency} | Duration: ${durationSeconds}s`);

  const startedAt = Date.now();
  const deadline = startedAt + durationSeconds * 1000;
  await Promise.all(Array.from({ length: concurrency }, () => runWorker(deadline)));
  const elapsedSeconds = (Date.now() - startedAt) / 1000;

  const averageLatency =
    stats.latencies.reduce((sum, value) => sum + value, 0) / (stats.total || 1);

  console.log(`Total requests: ${stats.total}`);
  console.log(`Failed requests: ${stats.failed}`);
  console.log(`Requests per second: ${(stats.total / elapsedSeconds).toFixed(0)}`);
  console.log(`Latency avg: ${averageLatency.toFixed(1)} ms`);
  console.log(`Latency p95: ${percentile(stats.latencies, 0.95).toFixed(1)} ms`);

  if (stats.failed > 0) {
    process.exitCode = 1;
  }
};

main().catch((error) => {
  console.error('Load test failed:', error);
  process.exit(1);
});
