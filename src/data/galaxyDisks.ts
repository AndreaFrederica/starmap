// M31 mosaic calibration measured on the NASA/STScI compass image and on m31.webp.
// https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/
export const ANDROMEDA_DISK = {
  radiusLy: 110_000,
  positionAngleDeg: 38, // Major axis, east of celestial north.
  inclinationDeg: 77, // Northwest is the near side of the disk.
  imageWidthLy: 180_000,
  // The mosaic is registered to the apparent major and minor axes, centered on the nucleus.
  textureUrl: '/textures/messier/m31-mosaic.webp',
};

// Representative inner-disk orientation from Corbelli et al. (2014), Fig. 3.
// https://arxiv.org/abs/1409.2665
export const TRIANGULUM_DISK = { radiusLy: 45_000, positionAngleDeg: 22, inclinationDeg: 54 };
