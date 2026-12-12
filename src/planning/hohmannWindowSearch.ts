import {
  windowMinimaIndices,
  windowSampleDays,
  windowStepMs,
  type DepartureWindow,
  type WindowJob,
  type WindowRoute,
  type WindowWorkerReply,
  type WindowWorkerRequest,
} from './hohmannWindows';

export async function searchHohmannWindows(
  route: WindowRoute,
  startMs: number,
  days: number,
  cancelSignal: AbortSignal,
  onProgress: (fraction: number) => void,
  onPreview: (windows: DepartureWindow[]) => void,
): Promise<DepartureWindow[]> {
  const stepMs = windowStepMs(route);
  const { stepDays, sampledDays } = windowSampleDays(days);
  const batchSize = 4;
  const sampleJobs: WindowJob[] = [];
  for (let index = 0; index < sampledDays.length; index += batchSize) {
    sampleJobs.push({ kind: 'sample', days: sampledDays.slice(index, index + batchSize) });
  }
  // Leave one logical processor for the map and cap contention on large machines.
  const logicalProcessors = navigator.hardwareConcurrency || 2;
  const workerCount = Math.min(8, sampleJobs.length, Math.max(1, logicalProcessors - 1));
  const workers: Worker[] = [];
  const cleanup = new AbortController();
  const signal = AbortSignal.any([cancelSignal, cleanup.signal]);

  async function runJobs(jobs: WindowJob[], onCompleted: (fraction: number) => void) {
    let nextJob = 0;
    let completed = 0;
    const batches: (DepartureWindow | null)[][] = [];
    await Promise.all(workers.map(async (worker) => {
      while (nextJob < jobs.length) {
        signal.throwIfAborted();
        const index = nextJob++;
        batches[index] = await new Promise<(DepartureWindow | null)[]>((resolve, reject) => {
          const abort = () => finish(() => reject(new DOMException('Search cancelled', 'AbortError')));
          function finish(settle: () => void) {
            signal.removeEventListener('abort', abort);
            worker.onmessage = null;
            worker.onerror = null;
            settle();
          }
          signal.addEventListener('abort', abort, { once: true });
          worker.onmessage = ({ data }: MessageEvent<WindowWorkerReply>) => {
            if ('error' in data) finish(() => reject(new Error(data.error)));
            else finish(() => resolve(data.results));
          };
          worker.onerror = (error) => finish(() => reject(new Error(error.message)));
          try {
            worker.postMessage(jobs[index]);
          } catch (error) {
            finish(() => reject(error instanceof Error ? error : new Error(String(error))));
          }
        });
        onCompleted(++completed / jobs.length);
      }
    }));
    return batches.flat();
  }

  async function runPass(passRoute: WindowRoute, reportProgress: (fraction: number) => void) {
    signal.throwIfAborted();
    const init: WindowWorkerRequest = { kind: 'init', route: passRoute, startMs, stepMs };
    for (const worker of workers) worker.postMessage(init);
    const samples = await runJobs(sampleJobs, (fraction) => reportProgress(0.8 * fraction));
    const refineJobs = windowMinimaIndices(samples).map((index): WindowJob => ({
      kind: 'refine', day: sampledDays[index]!, limit: days, stepDays,
    }));
    const refined = await runJobs(refineJobs, (fraction) => reportProgress(0.8 + 0.2 * fraction));
    const windows = new Map<number, DepartureWindow>();
    for (const candidate of [samples[0], ...refined]) {
      if (candidate) windows.set(candidate.launchMs, candidate);
    }
    return [...windows.values()].sort((a, b) => a.totalDv - b.totalDv || a.launchMs - b.launchMs);
  }

  try {
    for (let index = 0; index < workerCount; index++) {
      workers.push(new Worker(new URL('./hohmannWindows.worker.ts', import.meta.url), { type: 'module' }));
    }
    if (route.options.enableGravityAssist && (route.options.hohmannSpeedFactor ?? 1) <= 1.02) {
      const direct = { ...route, options: { ...route.options, enableGravityAssist: false } };
      onPreview(await runPass(direct, () => {}));
    }
    return await runPass(route, onProgress);
  } finally {
    cleanup.abort();
    for (const worker of workers) worker.terminate();
  }
}
