import { computeItinerary } from './propulsion';

self.onmessage = ({ data }: MessageEvent<Parameters<typeof computeItinerary>>) => {
  self.postMessage(computeItinerary(...data));
};
