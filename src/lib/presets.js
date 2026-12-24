/* Sensor and lens presets for the shared System configuration.
   Named sensors carry the source of their figures; effective arrays are
   used where distributor and camera listings differ (cameras often read out
   a slightly smaller window, e.g. 2448×2048 instead of 2464×2056).
   Verified December 2026 — check the current datasheet before a design review. */

const generic = (id, label, width, height, pitch, wavelength, note) => ({ id, group: 'Typical formats', label, width, height, pitch, wavelength, note });
const named = (id, label, width, height, pitch, wavelength, note, source) => ({ id, group: 'Named sensors', label, width, height, pitch, wavelength, note, source });

export const SENSOR_PRESETS = [
  generic('lwir-320-17', '320×240 · 17 µm · uncooled LWIR', 320, 240, 17, 10, 'Legacy microbolometer'),
  generic('lwir-640-12', '640×512 · 12 µm · uncooled LWIR', 640, 512, 12, 10, 'Common thermal core'),
  generic('lwir-1280-12', '1280×1024 · 12 µm · uncooled LWIR', 1280, 1024, 12, 10, 'HD microbolometer'),
  generic('mwir-640-15', '640×512 · 15 µm · cooled MWIR', 640, 512, 15, 4, 'InSb / MCT cooled'),
  generic('mwir-1280-10', '1280×1024 · 10 µm · cooled MWIR', 1280, 1024, 10, 4, 'HD cooled'),
  generic('swir-640-15', '640×512 · 15 µm · InGaAs SWIR', 640, 512, 15, 1.55, 'Classic InGaAs'),
  generic('vis-vga-6', '640×480 · 6 µm · VGA CMOS', 640, 480, 6, 0.55, 'Low-resolution machine vision'),
  generic('vis-2mp-3', '1920×1080 · 3 µm · Full-HD CMOS', 1920, 1080, 3, 0.55, '1/2.8″ class'),
  generic('vis-5mp-345', '2448×2048 · 3.45 µm · 5 MP CMOS', 2448, 2048, 3.45, 0.55, '2/3″ class, global shutter'),
  generic('vis-12mp-345', '4096×3000 · 3.45 µm · 12 MP CMOS', 4096, 3000, 3.45, 0.55, '1.1″ class'),
  generic('vis-20mp-24', '5472×3648 · 2.4 µm · 20 MP CMOS', 5472, 3648, 2.4, 0.55, '1″ class, rolling shutter'),
  named('sony-imx250', 'Sony IMX250 · 2464×2056 · 3.45 µm', 2464, 2056, 3.45, 0.55, 'Pregius global shutter, 2/3″', 'FRAMOS IMX250 product page; Basler IMX comparison'),
  named('sony-imx264', 'Sony IMX264 · 2464×2056 · 3.45 µm', 2464, 2056, 3.45, 0.55, 'Pregius global shutter, 2/3″', 'FRAMOS IMX264 product page; Basler IMX comparison'),
  named('sony-imx304', 'Sony IMX304 · 4112×3008 · 3.45 µm', 4112, 3008, 3.45, 0.55, 'Pregius global shutter, 1.1″', 'FRAMOS IMX304 product page; Commonlands sensor reference'),
  named('sony-imx174', 'Sony IMX174 · 1920×1200 · 5.86 µm', 1920, 1200, 5.86, 0.55, 'Pregius global shutter, 1/1.2″', 'FRAMOS IMX174 product page; Balluff'),
  named('sony-imx990', 'Sony IMX990 · 1296×1032 · 5 µm SWIR', 1296, 1032, 5, 1.3, 'SenSWIR 0.4–1.7 µm, 1/2″', 'FRAMOS launch note; Vision Systems Design'),
  named('sony-imx991', 'Sony IMX991 · 656×520 · 5 µm SWIR', 656, 520, 5, 1.3, 'SenSWIR 0.4–1.7 µm, 1/4″', 'FRAMOS launch note; Vision Systems Design'),
  named('flir-boson-640', 'Teledyne FLIR Boson 640 · 640×512 · 12 µm', 640, 512, 12, 10, 'Uncooled LWIR, NETD < 40–60 mK by grade', 'Teledyne FLIR Boson product page and datasheet'),
  named('flir-lepton-35', 'Teledyne FLIR Lepton 3.5 · 160×120 · 12 µm', 160, 120, 12, 10, 'Radiometric uncooled LWIR', 'Teledyne FLIR Lepton 3/3.5 datasheet'),
];

export const LENS_PRESETS = [
  { id: 'mv-6', label: '6 mm · wide machine-vision', focal: 6 },
  { id: 'mv-8', label: '8 mm · machine vision', focal: 8 },
  { id: 'mv-12', label: '12 mm · machine vision', focal: 12 },
  { id: 'mv-16', label: '16 mm · machine vision', focal: 16 },
  { id: 'mv-25', label: '25 mm · machine vision', focal: 25 },
  { id: 'mv-35', label: '35 mm · machine vision', focal: 35 },
  { id: 'mv-50', label: '50 mm · machine vision', focal: 50 },
  { id: 'ir-9', label: '9 mm · wide thermal', focal: 9 },
  { id: 'ir-19', label: '19 mm · thermal', focal: 19 },
  { id: 'ir-35', label: '35 mm · thermal', focal: 35 },
  { id: 'ir-75', label: '75 mm · long-range thermal', focal: 75 },
  { id: 'ir-150', label: '150 mm · long-range thermal', focal: 150 },
  { id: 'zoom-300', label: '300 mm · surveillance tele', focal: 300 },
];

/** The sensor preset that matches a System configuration exactly, if any. */
export function matchSensorPreset(sys) {
  return SENSOR_PRESETS.find((p) => p.width === sys.width && p.height === sys.height && p.pitch === sys.pitch && p.wavelength === sys.wavelength) ?? null;
}
