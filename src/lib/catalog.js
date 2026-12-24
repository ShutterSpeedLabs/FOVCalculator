/* ============================================================
   FOVLab tool catalog — the single list of every page with a
   calculator. Drives the tools hub, the industrial index, the
   header search and the task shortcuts. Pure data + search.
   `path` is relative to the site base (no leading slash).
   ============================================================ */

/** Category groups, in display order. `section` decides which index lists them. */
export const CATEGORIES = [
  { key: 'eoir', label: 'EO/IR range & analysis', section: 'tools' },
  { key: 'optics', label: 'Optical foundations', section: 'tools' },
  { key: 'system', label: 'System performance', section: 'tools' },
  { key: 'radiometry', label: 'Radiometry & photometry', section: 'tools' },
  { key: 'lasers', label: 'Lasers & beams', section: 'tools' },
  { key: 'mv-measure', label: 'Measurement & accuracy', section: 'industrial' },
  { key: 'mv-optics', label: 'Machine-vision optics', section: 'industrial' },
  { key: 'mv-light', label: 'Illumination & lasers', section: 'industrial' },
  { key: 'mv-camera', label: 'Line scan, camera & interfaces', section: 'industrial' },
  { key: 'mv-deploy', label: 'System & deployment', section: 'industrial' },
];

const t = (path, category, icon, name, text, keywords = '') => ({ path, category, icon, name, text, keywords });

export const TOOLS = [
  /* EO/IR range & analysis */
  t('', 'eoir', 'target', 'EO/IR range performance', 'FOV, IFOV, STANAG 4347 D/R/I ranges, MRTD method and Johnson criteria.', 'calculator stanag johnson detection recognition identification dri dori mrtd netd thermal range home'),
  t('tools/ttp-curves/', 'eoir', 'chart', 'TTP probability curves', 'P(detect/recognise/identify) versus range around the Johnson R50 ranges.', 'target transfer probability detection recognition identification'),
  t('tools/turbulence/', 'eoir', 'wifi', 'Turbulence & seeing', 'Fried parameter r₀ and seeing blur in µrad and pixels versus range.', 'cn2 fried r0 seeing scintillation atmosphere'),
  t('tools/spectral-bands/', 'eoir', 'chart', 'Spectral band transmission', 'Visible, SWIR, MWIR and LWIR transmittance versus range.', 'swir mwir lwir visible atmosphere humidity band'),
  t('tools/aspect-area/', 'eoir', 'grid', 'Projected area vs aspect', 'Box-target projected area and effective critical dimension vs azimuth.', 'target critical dimension silhouette aspect azimuth elevation vehicle'),
  t('tools/ttp-range/', 'eoir', 'target', 'TTP range performance', 'TTP metric with an MRT or system-CTF threshold: P(detect/recognise/identify) vs range.', 'ttp targeting task performance nvipm nvtherm range detection recognition identification v50 mrt ctf contrast threshold eye display turbulence'),
  t('tools/niirs-giqe/', 'eoir', 'chart', 'NIIRS image quality (GIQE)', 'NIIRS from GSD, RER, overshoot, noise gain and SNR by GIQE 4 and 5.', 'niirs giqe image quality interpretability isr gsd rer'),
  t('tools/gsd-footprint/', 'eoir', 'grid', 'GSD & footprint', 'Airborne GSD, slant range, ground footprint, swath and coverage rate.', 'gsd ground sample distance footprint swath uav drone airborne altitude coverage look angle'),
  t('tools/atmosphere/', 'eoir', 'wifi', 'Atmospheric transmission', 'Koschmieder extinction from visibility, transmission vs range, attenuation in dB.', 'visibility extinction koschmieder fog haze sigma transmission'),

  /* Optical foundations */
  t('tools/lens/', 'optics', 'ruler', 'Lens & imaging equation', 'Image distance, magnification and image height for any object distance.', 'thin lens equation magnification object distance image distance'),
  t('tools/stops/', 'optics', 'target', 'Stops, pupils & f-number', 'Entrance pupil, working f/#, numerical aperture and relative light.', 'f-number aperture na numerical aperture entrance pupil working fnumber'),
  t('tools/etendue/', 'optics', 'layers', 'Étendue & optical invariant', 'Throughput, cone solid angle, coupling efficiency and the Lagrange invariant.', 'etendue throughput lagrange invariant coupling solid angle'),
  t('tools/diffraction/', 'optics', 'grid', 'Diffraction & resolution', 'Airy disk, Rayleigh and Dawes limits, cut-off and pixels per Airy.', 'airy disk rayleigh sparrow dawes resolution limit cutoff'),
  t('tools/dof/', 'optics', 'chart', 'Depth of field & focus', 'Hyperfocal distance, near and far limits, total DoF.', 'depth of field dof hyperfocal circle of confusion focus'),
  t('tools/sensor/', 'optics', 'table', 'Sensor format & coverage', 'Physical sensor size, diagonal, image-circle coverage and FOV.', 'sensor size format diagonal image circle field of view fov'),
  t('tools/optimal-aperture/', 'optics', 'target', 'Optimal aperture finder', 'Airy disk vs depth of field, pixel-matched f-number and a per-stop table.', 'best aperture f-number diffraction depth of field sweet spot'),
  t('tools/cra-mismatch/', 'optics', 'target', 'Chief-ray angle mismatch', 'Lens vs sensor CRA, cos⁴ illumination loss and a shading risk grade.', 'cra chief ray angle microlens shading vignetting'),
  t('tools/athermalization/', 'optics', 'sun', 'Athermalization', 'Thermal focus shift of IR lenses vs housing and depth of focus.', 'athermal athermalization thermal defocus germanium dn/dt tgc housing temperature focus shift'),
  t('tools/strehl-ratio/', 'optics', 'target', 'Strehl ratio & wavefront error', 'Maréchal Strehl from RMS σ in waves, with the λ/14 criterion.', 'strehl wavefront rms marechal aberration diffraction limited'),

  /* System performance */
  t('tools/mtf/', 'system', 'chart', 'MTF budget', 'Diffraction × detector × motion MTF, MTF50 and contrast at Nyquist.', 'mtf modulation transfer function sharpness mtf50 nyquist resolution'),
  t('tools/link-budget/', 'system', 'zap', 'Laser / LiDAR link budget', 'Spot size, received power, signal electrons, SNR and maximum range.', 'lidar laser rangefinder link budget snr received power prf'),
  t('tools/data-rate/', 'system', 'table', 'Data rate & storage', 'Raw vs compressed bitrate, frame size, storage for a capture duration.', 'bandwidth bitrate storage compression video recording'),
  t('tools/motion-blur/', 'system', 'layers', 'Motion blur & stabilization', 'Blur in pixels, maximum exposure, motion MTF at Nyquist.', 'motion blur smear exposure stabilisation stabilization jitter'),
  t('tools/rolling-shutter/', 'system', 'layers', 'Rolling-shutter distortion', 'Readout time × angular rate → skew in pixels, with a sheared-frame view.', 'rolling shutter skew readout global shutter'),
  t('tools/bit-depth/', 'system', 'table', 'Bit-depth & quantisation', 'ADC step, quantisation noise, SQNR and effective bits vs full well.', 'adc bit depth quantization quantisation sqnr effective bits'),
  t('tools/pixel-binning/', 'system', 'grid', 'Pixel binning', '2×2–4×4 binning: effective pitch, IFOV, megapixels and data rate.', 'binning 2x2 super pixel'),
  t('tools/stereo-depth/', 'system', 'ruler', 'Stereo depth error', 'Disparity accuracy → depth error versus range for a stereo pair.', 'stereo depth baseline disparity 3d'),
  t('tools/swap-budget/', 'system', 'zap', 'SWaP power budget', 'Average watts, battery life and heat load: sensor, processor, TX duty, cooling.', 'swap power battery heat cooling size weight'),
  t('tools/los-stability/', 'system', 'target', 'Line-of-sight stability budget', 'RSS jitter budget vs IFOV and jitter MTF at Nyquist.', 'los line of sight jitter stabilisation stabilization gimbal vibration budget'),
  t('tools/latency-budget/', 'system', 'zap', 'Glass-to-glass latency', 'End-to-end video latency by stage and the resulting pointing lag.', 'latency glass to glass delay video encoder display lag'),
  t('tools/error-budget/', 'system', 'table', 'Error budget builder', 'RSS vs worst-case combination of contributors against a requirement.', 'error budget rss worst case allocation tolerance stack requirement'),
  t('tools/slanted-edge/', 'system', 'chart', 'Slanted-edge MTF simulator', 'Oversampling 1/sin θ and a synthetic edge-spread sample grid.', 'slanted edge iso 12233 sfr esf lsf mtf'),

  /* Radiometry & photometry */
  t('tools/blackbody/', 'radiometry', 'sun', 'Blackbody & band radiance', 'Planck radiance, Wien peak, band integration and in-band fraction.', 'planck wien stefan boltzmann blackbody radiance temperature'),
  t('tools/radiometry/', 'radiometry', 'zap', 'Radiometric chain', 'Radiance → irradiance → photons → signal electrons → well fill.', 'radiance irradiance photons electrons full well signal'),
  t('tools/exposure/', 'radiometry', 'shield', 'Exposure, SNR & dynamic range', 'Shot, dark and read noise budget, SNR and DR in dB and bits.', 'snr noise shot read dark dynamic range exposure'),
  t('tools/photometry/', 'radiometry', 'chart', 'Photometry ↔ radiometry', 'V(λ), luminous efficacy, lux ↔ W/m², lumens ↔ watts.', 'lux lumen candela photometric luminous efficacy'),
  t('tools/netd-detector/', 'radiometry', 'shield', 'NETD from detector specs', 'NETD from D*, pitch, f-number, integration time and band.', 'netd d* detectivity sensitivity cooled insb mct noise equivalent temperature'),
  t('tools/thermal-contrast/', 'radiometry', 'sun', 'Thermal contrast & emissivity', 'Apparent ΔT with emissivity, reflected ambient and atmospheric path.', 'emissivity delta t thermal contrast apparent temperature'),

  /* Lasers & beams */
  t('tools/gaussian-beam/', 'lasers', 'grid', 'Gaussian beam propagation', 'Rayleigh range, beam expansion, divergence and focused waist.', 'gaussian beam waist rayleigh range divergence laser'),
  t('tools/laser-safety/', 'lasers', 'zap', 'Laser eye safety estimator', 'Irradiance vs range, ×MPE and nominal ocular hazard distance (estimate only).', 'laser safety mpe nohd eye hazard'),
  t('tools/lidar-density/', 'lasers', 'grid', 'LiDAR point density', 'Points per revolution, spacing and points/m² from PRF, scan and channels.', 'lidar point cloud density spacing prf channels'),

  /* Industrial: measurement & accuracy */
  t('industrial/fov-solver/', 'mv-measure', 'target', 'FOV & working-distance solver', 'Object field from sensor, focal length and distance, plus the focal length for a target width.', 'field of view fov working distance lens selection focal length'),
  t('industrial/mm-per-px/', 'mv-measure', 'ruler', 'Magnification & mm/px', 'Image size, magnification, mm per pixel and pixels per mm.', 'mm per pixel magnification resolution spatial'),
  t('industrial/accuracy-planner/', 'mv-measure', 'chart', 'Measurement accuracy planner', 'Edge uncertainty, multi-edge averaging and whether a tolerance is achievable.', 'subpixel accuracy tolerance repeatability measurement'),
  t('industrial/height-tilt-error/', 'mv-measure', 'layers', 'Height & tilt measurement error', 'Perspective shift from height offsets and footprint error from part tilt.', 'perspective parallax height tilt error'),
  t('industrial/thermal-expansion/', 'mv-measure', 'sun', 'Thermal expansion', 'Scale error in µm and ppm for a part length, ΔT and material.', 'thermal expansion cte alpha steel aluminium'),
  t('industrial/resolution-selector/', 'mv-measure', 'grid', 'Resolution selector', 'FOV and smallest feature → required megapixels, with pixels per feature.', 'megapixels camera resolution selection feature size'),
  t('industrial/defect-detectability/', 'mv-measure', 'target', 'Defect detectability', 'Defect size in pixels, SNR against noise and a detectability verdict.', 'defect detection rose snr contrast scratch'),
  t('industrial/occlusion/', 'mv-measure', 'layers', 'Occlusion check', 'Can the camera see the feature through an opening at an angle?', 'occlusion line of sight opening angle hidden'),
  t('industrial/calibration-budget/', 'mv-measure', 'ruler', 'Calibration uncertainty', 'Residual, repeatability and target error combined into total uncertainty.', 'calibration uncertainty budget residual'),
  t('industrial/gauge-rr/', 'mv-measure', 'chart', 'Gauge R&R', 'Repeatability + reproducibility as % of tolerance, ndc and a verdict.', 'gauge r&r grr msa aiag repeatability reproducibility ndc'),

  /* Industrial: optics */
  t('industrial/usaf-1951/', 'mv-optics', 'grid', 'USAF 1951 resolution', 'Group/element to line pairs per mm, bar width and pixels per bar.', 'usaf 1951 resolution target line pairs lp/mm'),
  t('industrial/telecentric-range/', 'mv-optics', 'target', 'Telecentric range', 'One-pixel focus depth and residual shift from a non-telecentric angle.', 'telecentric depth of field focus'),
  t('industrial/close-up-rings/', 'mv-optics', 'layers', 'Close-up rings', 'Magnification, working-distance change and exposure factor from an extension ring.', 'extension tube spacer macro close up'),
  t('industrial/distortion-vignetting/', 'mv-optics', 'chart', 'Distortion & vignetting', 'Pixel shift from distortion and cos⁴ relative illumination across the field.', 'distortion barrel pincushion vignetting cos4 relative illumination'),
  t('industrial/lens-sensor/', 'mv-optics', 'target', 'Lens–sensor compatibility', 'Image circle vs sensor diagonal, coverage and flange-back margin.', 'image circle mount c-mount flange back sensor format'),
  t('industrial/telecentric-vs-entocentric/', 'mv-optics', 'layers', 'Telecentric vs entocentric', 'Perspective shift at the field edge from part height, side by side.', 'telecentric entocentric perspective'),
  t('industrial/polarisation/', 'mv-optics', 'sun', 'Polarisation & glare', 'Stokes parameters, degree of polarisation and crossed-polariser contrast.', 'polarization polarisation stokes glare dop'),
  t('industrial/filter-selector/', 'mv-optics', 'shield', 'Optical filter selector', 'Bandpass, ND and polariser stacked into transmission and exposure.', 'filter bandpass nd neutral density stops'),
  t('industrial/chromatic-aberration/', 'mv-optics', 'chart', 'Chromatic aberration', 'Lateral colour shift in µm and pixels across the field.', 'chromatic aberration lateral color colour fringe'),

  /* Industrial: illumination */
  t('industrial/illumination-fov/', 'mv-light', 'sun', 'Illuminated FOV & backlight', 'Lit diameter at the object, required backlight size and margin.', 'lighting ring light backlight illumination cone'),
  t('industrial/laser-triangulation/', 'mv-light', 'zap', 'Laser triangulation', 'Line length, lateral resolution and height resolution per pixel.', 'laser line triangulation 3d profile height'),
  t('industrial/led-strobe/', 'mv-light', 'zap', 'LED strobe pulse', 'Duty cycle, average power, motion blur and the maximum pulse for ½ pixel.', 'strobe flash led pulse freeze motion'),

  /* Industrial: line scan, camera & interfaces */
  t('industrial/line-scan/', 'mv-camera', 'table', 'Line-scan rate & data rate', 'Line frequency from conveyor speed, data rate and maximum exposure.', 'line scan conveyor line rate web inspection'),
  t('industrial/encoder-sync/', 'mv-camera', 'grid', 'Encoder sync', 'µm per encoder tick, ticks per object pixel and the divider to use.', 'encoder trigger divider line scan'),
  t('industrial/interface-bandwidth/', 'mv-camera', 'zap', 'Interface bandwidth', 'GigE / USB3 / Camera Link / CoaXPress vs frame size and frame rate.', 'gige usb3 camera link coaxpress bandwidth fps'),
  t('industrial/colour-pipeline/', 'mv-camera', 'chart', 'Colour pipeline', 'Bayer sampling, per-channel QE and white-balance gains.', 'bayer color colour white balance demosaic qe'),
  t('industrial/trigger-timing/', 'mv-camera', 'target', 'Trigger & timing', 'Latency and jitter in mm and px, strobe delay and max line rate.', 'trigger latency jitter timing'),

  /* Industrial: deployment */
  t('industrial/throughput/', 'mv-deploy', 'layers', 'Throughput & cycle time', 'Exposure + processing + transfer → parts per hour and bottleneck.', 'cycle time throughput parts per hour takt'),
  t('industrial/inspection-roi/', 'mv-deploy', 'chart', 'Inspection ROI', 'Manual vs automated time, annual saving and payback.', 'roi payback cost saving business case'),
];

/** Task shortcuts: "I want to…" → the tool to start with. */
export const TASKS = [
  { label: 'Predict detection range', hint: 'STANAG / Johnson D-R-I for a thermal camera', path: '' },
  { label: 'Choose a lens for my field of view', hint: 'Focal length from sensor and working distance', path: 'industrial/fov-solver/' },
  { label: 'Pick a camera resolution', hint: 'Megapixels from FOV and smallest feature', path: 'industrial/resolution-selector/' },
  { label: 'Check image sharpness', hint: 'MTF budget: optics × pixels × motion', path: 'tools/mtf/' },
  { label: 'Estimate signal & noise', hint: 'Shot, read and dark noise → SNR', path: 'tools/exposure/' },
  { label: 'Size a laser or LiDAR', hint: 'Received power, SNR and max range', path: 'tools/link-budget/' },
  { label: 'Freeze motion', hint: 'Exposure or strobe pulse for < 1 px blur', path: 'tools/motion-blur/' },
  { label: 'Qualify a measurement system', hint: 'Gauge R&R against the tolerance', path: 'industrial/gauge-rr/' },
];

export const categoryLabel = (key) => CATEGORIES.find((c) => c.key === key)?.label ?? key;
export const toolsInSection = (section) => {
  const keys = new Set(CATEGORIES.filter((c) => c.section === section).map((c) => c.key));
  return TOOLS.filter((tool) => keys.has(tool.category));
};

/** Lower-case, strip accents and unify Greek/µ so "etendue" finds "Étendue". */
export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/µ/g, 'u')
    .replace(/[^a-z0-9/&]+/g, ' ')
    .trim();
}

/**
 * Rank tools for a query. Every query word must match somewhere (name, keywords,
 * category or description); name and word-start matches score highest.
 * @param {string} query
 * @param {typeof TOOLS} [tools]
 * @returns {typeof TOOLS} matching tools, best first (all tools for an empty query)
 */
export function searchTools(query, tools = TOOLS) {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return tools.slice();
  const scored = [];
  tools.forEach((tool, index) => {
    const fields = [
      [normalize(tool.name), 10],
      [normalize(tool.keywords), 5],
      [normalize(categoryLabel(tool.category)), 3],
      [normalize(tool.text), 2],
    ];
    let total = 0;
    for (const word of words) {
      let best = 0;
      for (const [field, weight] of fields) {
        const at = field.indexOf(word);
        if (at === -1) continue;
        const wordStart = at === 0 || field[at - 1] === ' ' || field[at - 1] === '/';
        best = Math.max(best, weight * (wordStart ? 2 : 1));
      }
      if (best === 0) return; // every word must match
      total += best;
    }
    scored.push({ tool, total, index });
  });
  return scored.sort((a, b) => b.total - a.total || a.index - b.index).map((s) => s.tool);
}
