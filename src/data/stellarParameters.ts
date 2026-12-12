/** Approximate main-sequence mass ranges by spectral class, in solar masses. */
const MASS_RANGES: Readonly<Record<string, readonly [number, number]>> = {
  O: [16, 60],
  B: [2.1, 16],
  A: [1.4, 2.1],
  F: [1.04, 1.4],
  G: [0.8, 1.04],
  K: [0.45, 0.8],
  M: [0.08, 0.45],
};
const DEFAULT_MASS: Readonly<Record<string, number>> = {
  O: 16,
  B: 6,
  A: 2,
  F: 1.3,
  G: 1,
  K: 0.75,
  M: 0.3,
};

/** Stock KSP 1 values from https://wiki.kerbalspaceprogram.com/wiki/Kerbol. */
export const KSP_KERBOL_GM_KM3_S2 = 1.1723328e9;

/** Estimate stellar mass from a spectral class when no dynamical mass is available. */
export function estimateStellarMassSolar(spectralType?: string, colorIndex?: number): number {
  const spectralClass = spectralType?.trim().charAt(0).toUpperCase();
  if (spectralClass === 'D') return 0.6;
  const luminosityClass = spectralType?.match(/Ia\+|Ia0|Iab|Ib|Ia|II|III|IV|V/i)?.[0]?.toUpperCase();
  if (luminosityClass && luminosityClass !== 'V') {
    if (['I', 'IA+', 'IA0', 'IAB', 'IB', 'IA'].includes(luminosityClass)) {
      const massByLuminosityClass: Readonly<Record<string, Readonly<Record<string, number>>>> = {
        'IA+': { O: 70, B: 45, A: 35, F: 30, G: 25, K: 20, M: 18 },
        IA0: { O: 60, B: 40, A: 32, F: 28, G: 25, K: 18, M: 16 },
        IAB: { O: 45, B: 30, A: 25, F: 20, G: 18, K: 14, M: 12 },
        IA: { O: 40, B: 28, A: 23, F: 19, G: 17, K: 14, M: 12 },
        IB: { O: 35, B: 24, A: 20, F: 17, G: 15, K: 12, M: 10 },
        I: { O: 35, B: 24, A: 20, F: 17, G: 15, K: 12, M: 10 },
      };
      return massByLuminosityClass[luminosityClass]?.[spectralClass ?? ''] ?? 15;
    }
    if (luminosityClass === 'II') {
      return ({ O: 20, B: 10, A: 4, F: 3, G: 2.5, K: 2, M: 1.5 }[spectralClass ?? ''] ?? 2);
    }
    if (luminosityClass === 'III') {
      return ({ O: 40, B: 8, A: 3, F: 2, G: 1.5, K: 1.3, M: 1.2 }[spectralClass ?? ''] ?? 1.5);
    }
    if (luminosityClass === 'IV') {
      const range = spectralClass ? MASS_RANGES[spectralClass] : undefined;
      return range ? ((range[0] + range[1]) / 2) * 1.1 : 1.1;
    }
  }
  const range = spectralClass ? MASS_RANGES[spectralClass] : undefined;
  if (range && spectralClass) {
    const subtypeText = spectralType?.trim().slice(1).match(/^\d(?:\.\d)?/)?.[0];
    if (!subtypeText) return DEFAULT_MASS[spectralClass]!;
    const subtype = Math.max(0, Math.min(9, Number(subtypeText))) / 9;
    return range[0] + (range[1] - range[0]) * (1 - subtype);
  }

  if (colorIndex === undefined || !Number.isFinite(colorIndex)) return 1;
  if (colorIndex < -0.2) return 16;
  if (colorIndex < 0.0) return 2.1;
  if (colorIndex < 0.3) return 1.4;
  if (colorIndex < 0.58) return 1.05;
  if (colorIndex < 0.82) return 0.85;
  if (colorIndex < 1.4) return 0.55;
  return 0.2;
}
