import { computeNBodyManeuverRoute } from './nbody';

self.onmessage = ({ data }: MessageEvent<Parameters<typeof computeNBodyManeuverRoute>>) => {
  try {
    self.postMessage(computeNBodyManeuverRoute(...data));
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
