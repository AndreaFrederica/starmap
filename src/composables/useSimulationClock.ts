import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useStarMapStore } from '@/stores/starmap-store';
import { CLOCK_RATES, NAVIGATION_RATES, stepRate } from '@/physics/timeRates';

export function useSimulationClock(opts: {
  isNavigating: () => boolean;
  flightProgress: () => number;
  playNavigation: () => void;
  pauseNavigation: () => void;
  replayNavigation: () => void;
}) {
  const store = useStarMapStore();
  const { timeWarpSecPerSec, simSpeed } = storeToRefs(store);

  const simEpochMs = ref(Date.now());
  const navLaunchEpochMs = ref(Date.now());
  const timePaused = ref(true);
  const calendarOpen = ref(false);
  const navigationPaused = ref(false);

  const playbackPaused = computed(() => opts.isNavigating() ? navigationPaused.value : timePaused.value);

  const formattedSimDate = computed(() => {
    const d = new Date(simEpochMs.value);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });

  function setTimeWarp(secPerSec: number) {
    timeWarpSecPerSec.value = secPerSec;
    timePaused.value = false;
  }

  function togglePlaybackPause() {
    if (!opts.isNavigating()) {
      timePaused.value = !timePaused.value;
    } else if (opts.flightProgress() >= 1) {
      opts.replayNavigation();
    } else if (navigationPaused.value) {
      opts.playNavigation();
    } else {
      opts.pauseNavigation();
    }
  }

  function onTimeWarpKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return;
    if (document.querySelector('.q-dialog[aria-modal="true"]')) return;
    const direction = event.code === 'Comma' ? -1 : event.code === 'Period' ? 1 : 0;
    if (!direction) return;
    event.preventDefault();
    if (opts.isNavigating()) simSpeed.value = stepRate(NAVIGATION_RATES, simSpeed.value, direction);
    else setTimeWarp(stepRate(CLOCK_RATES, timeWarpSecPerSec.value, direction));
  }

  function openCalendar() {
    timePaused.value = true;
    calendarOpen.value = true;
  }

  return {
    simEpochMs, navLaunchEpochMs, timePaused, calendarOpen, navigationPaused,
    playbackPaused, formattedSimDate, setTimeWarp, togglePlaybackPause, onTimeWarpKey, openCalendar,
  };
}
