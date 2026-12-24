/* "Show working" steps for the industrial / machine-vision tools.
   `tex` is typeset with KaTeX at build time; the renderer in
   scripts/tool-industrial.js supplies one numeric line per step, in order. */
const s = (what, tex) => ({ what, tex });
const r = String.raw;

export const INDUSTRIAL_EXPLAIN = {
  'fov-solver': [
    s('Sensor width', r`w = N_x \, p`),
    s('Object field width', r`\mathrm{FOV}_w = \dfrac{w \cdot \mathrm{WD}}{f}`),
    s('Object size of one pixel', r`\dfrac{\mathrm{mm}}{\mathrm{px}} = \dfrac{\mathrm{FOV}_w}{N_x}`),
    s('Focal length for the target width', r`f_\text{target} = \dfrac{w \cdot \mathrm{WD}}{\mathrm{FOV}_\text{target}}`),
  ],
  'mm-per-px': [
    s('Thin-lens magnification', r`m = \dfrac{f}{s - f}`),
    s('Image size on the sensor', r`h' = m \, h`),
    s('Object size of one pixel', r`\dfrac{\mathrm{mm}}{\mathrm{px}} = \dfrac{p}{m}`),
    s('Pixels per millimetre', r`\dfrac{\mathrm{px}}{\mathrm{mm}} = \dfrac{1}{\mathrm{mm/px}}`),
  ],
  'accuracy-planner': [
    s('Object size of one pixel', r`\dfrac{\mathrm{mm}}{\mathrm{px}} = \dfrac{p \cdot \mathrm{WD}}{f}`),
    s('Single-edge uncertainty', r`\sigma_1 = \dfrac{\mathrm{mm}}{\mathrm{px}} \cdot \delta_\text{sub}`),
    s('Averaging N edges', r`\sigma_N = \dfrac{\sigma_1}{\sqrt{N}}`),
    s('Margin against the tolerance', r`\text{ratio} = \dfrac{T}{\sigma_N}`),
  ],
  'height-tilt-error': [
    s('Perspective shift at the field edge', r`\Delta x_h = \dfrac{h \, w}{2 f}`),
    s('Footprint error from tilt', r`\Delta x_\theta = L \tan\theta`),
    s('Combined error', r`\Delta x = \sqrt{\Delta x_h^2 + \Delta x_\theta^2}`),
    s('In pixels', r`n = \dfrac{\Delta x}{p \cdot \mathrm{WD} / f}`),
  ],
  'thermal-expansion': [
    s('Length change', r`\Delta L = L \, \alpha \, \Delta T`),
    s('Relative change', r`\dfrac{\Delta L}{L} = \alpha \, \Delta T`),
    s('New length', r`L' = L + \Delta L`),
  ],
  'usaf-1951': [
    s('Spatial frequency of the element', r`\nu = 2^{\,g + (e-1)/6}\ \mathrm{lp/mm}`),
    s('Bar width on the target', r`b = \dfrac{1000}{2\nu}\ \mu\mathrm{m}`),
    s('Bar width on the sensor', r`b' = m \, b`),
    s('Pixels per bar', r`n = \dfrac{b'}{p}`),
  ],
  'telecentric-range': [
    s('Working f-number', r`N_w = N (1 + m)`),
    s('Cone half-angle', r`u = \arctan\dfrac{1}{2 N_w}`),
    s('Defocus for one pixel of blur', r`\Delta z = \dfrac{p}{2 \tan u}`),
    s('Shift from the residual angle', r`\Delta x = \Delta z \tan\theta_r`),
  ],
  'close-up-rings': [
    s('Magnification without the ring', r`m_0 = \dfrac{f}{s - f}`),
    s('Magnification with the ring', r`m_1 = m_0 + \dfrac{e}{f}`),
    s('New object distance', r`s_1 = f\left(1 + \dfrac{1}{m_1}\right)`),
    s('Exposure factor', r`k = \left(\dfrac{1 + m_1}{1 + m_0}\right)^2`),
  ],
  'distortion-vignetting': [
    s('Edge shift from distortion', r`\Delta = D \cdot x_\text{half}`),
    s('Field angle', r`\theta = \arctan\dfrac{y}{f}`),
    s('Relative illumination', r`E/E_0 = \cos^4\theta`),
  ],
  'illumination-fov': [
    s('Lit diameter at the object', r`D = 2 d \tan\theta`),
    s('Backlight size for the field', r`B = \mathrm{FOV} \cdot \dfrac{d_b}{d_o}`),
    s('Margin', r`D - \mathrm{FOV}`),
  ],
  'laser-triangulation': [
    s('Laser line length', r`\ell = 2\,\mathrm{WD} \tan(\theta_\text{fan}/2)`),
    s('Lateral resolution per pixel', r`\Delta x = \dfrac{p \cdot \mathrm{WD}}{f}`),
    s('Height resolution per pixel', r`\Delta z = \dfrac{p \cdot \mathrm{WD}}{f \tan\alpha}`),
  ],
  'led-strobe': [
    s('Duty cycle', r`D = t_p \, f_s`),
    s('Average optical power', r`\bar P = P_\text{peak} \, D`),
    s('Motion during the pulse', r`n = \dfrac{v \, t_p}{\mathrm{mm/px}}`),
    s('Longest pulse for ½ px blur', r`t_\text{max} = \dfrac{0.5 \cdot \mathrm{mm/px}}{v}`),
  ],
  'line-scan': [
    s('Line rate', r`f_\text{line} = \dfrac{v}{\Delta}`),
    s('Data rate', r`R = f_\text{line} \, N_x \, b`),
    s('Longest exposure', r`t_\text{max} = \dfrac{\Delta}{v}`),
  ],
  'encoder-sync': [
    s('Encoder resolution', r`\delta = \dfrac{1000}{k}\ \mu\mathrm{m}`),
    s('Ticks per object pixel', r`n = \dfrac{\Delta}{\delta}`),
    s('Divider and its sampling error', r`d = \operatorname{round}(n), \quad \varepsilon = \dfrac{|n - d|}{n}\,\Delta`),
  ],
  'interface-bandwidth': [
    s('Frame size', r`F = N_x \, N_y \, b`),
    s('Maximum frame rate', r`f_\text{max} = \dfrac{C}{F}`),
    s('Link utilisation', r`U = \dfrac{f \, F}{C}`),
  ],
  'colour-pipeline': [
    s('Pixels per colour (red, blue)', r`N_{R} = N_{B} = \dfrac{N_x N_y}{4}`),
    s('Green samples', r`N_G = \dfrac{N_x N_y}{2}`),
    s('White-balance gain, red', r`g_R = \dfrac{\mathrm{QE}_G \, L_\lambda(550)}{\mathrm{QE}_R \, L_\lambda(600)}`),
    s('White-balance gain, blue', r`g_B = \dfrac{\mathrm{QE}_G \, L_\lambda(550)}{\mathrm{QE}_B \, L_\lambda(450)}`),
  ],
  'trigger-timing': [
    s('Object size of one pixel', r`\dfrac{\mathrm{mm}}{\mathrm{px}} = \dfrac{p \cdot \mathrm{WD}}{f}`),
    s('Jitter as position error', r`n = \dfrac{v \, t_j}{\mathrm{mm/px}}`),
    s('Travel during the latency', r`x = v \, t_\text{lat}`),
    s('Line rate limit from exposure', r`f_\text{max} = \dfrac{1}{t_\text{exp}}`),
  ],
  'lens-sensor': [
    s('Sensor diagonal', r`d = p \sqrt{N_x^2 + N_y^2}`),
    s('Coverage', r`c = \min\!\left(1, \dfrac{\varnothing_\text{IC}}{d}\right)`),
    s('Back-focus margin', r`\Delta = F_\text{lens} - F_\text{mount}`),
  ],
  'telecentric-vs-entocentric': [
    s('Working distance for this field', r`\mathrm{WD} = \dfrac{\mathrm{FOV} \cdot f}{w}`),
    s('Entocentric edge shift', r`\Delta x = \dfrac{h \cdot \mathrm{FOV}}{2\,\mathrm{WD}}`),
    s('In pixels (telecentric ≈ 0)', r`n = \dfrac{\Delta x}{\mathrm{FOV}/N_x}`),
  ],
  'polarisation': [
    s('Total intensity', r`S_0 = \tfrac{1}{2}(I_0 + I_{45} + I_{90} + I_{135})`),
    s('Linear Stokes components', r`S_1 = I_0 - I_{90}, \quad S_2 = I_{45} - I_{135}`),
    s('Degree of polarisation', r`\mathrm{DoP} = \dfrac{\sqrt{S_1^2 + S_2^2}}{S_0}`),
    s('Polarisation angle', r`\psi = \tfrac{1}{2}\operatorname{atan2}(S_2, S_1)`),
  ],
  'filter-selector': [
    s('ND filter transmission', r`t_\text{ND} = 10^{-\mathrm{OD}}`),
    s('Polariser transmission', r`t_\text{pol} = 1 - \text{loss}`),
    s('Stack transmission', r`t = t_\text{band}\, t_\text{ND}\, t_\text{pol}`),
    s('Stops lost', r`\text{stops} = -\log_2 t`),
  ],
  'chromatic-aberration': [
    s('Colour shift at the edge', r`n = \dfrac{\mathrm{CA}}{p}`),
    s('At half field', r`n_{1/2} = \dfrac{n}{2}`),
    s('Shift per mm of field', r`\dfrac{n}{y_\text{half}}`),
  ],
  'resolution-selector': [
    s('Required pixels across the field', r`N_\text{req} = \dfrac{\mathrm{FOV}}{a} \, k`),
    s('Required megapixels', r`\mathrm{MP} = \dfrac{N_\text{req}^2 \, (N_y/N_x)}{10^6}`),
    s('Pixels per feature now', r`k_\text{now} = \dfrac{a}{\mathrm{FOV}/N_x}`),
  ],
  'defect-detectability': [
    s('Object size of one pixel', r`\dfrac{\mathrm{mm}}{\mathrm{px}} = \dfrac{p \cdot \mathrm{WD}}{f}`),
    s('Defect size and area in pixels', r`n = \dfrac{d}{\mathrm{mm/px}}, \quad N = n^2`),
    s('Per-pixel contrast SNR', r`\mathrm{SNR}_\text{px} = \dfrac{C \, \min(1, N) \, S}{\sigma}`),
    s('Integrated SNR (Rose)', r`\mathrm{SNR} = \mathrm{SNR}_\text{px} \sqrt{\max(1, N)}`),
  ],
  'occlusion': [
    s('Sideways offset of the line of sight', r`x = d \tan\theta`),
    s('Clearance at the opening', r`c = \dfrac{a}{2} - x`),
    s('Steepest usable angle', r`\theta_\text{max} = \arctan\dfrac{a}{2d}`),
  ],
  'calibration-budget': [
    s('Residual in mm', r`u_r = r \cdot \mathrm{mm/px}`),
    s('Repeatability in mm', r`u_p = q \cdot \mathrm{mm/px}`),
    s('Combined uncertainty (RSS)', r`u = \sqrt{\dfrac{u_r^2}{n} + u_p^2 + u_t^2}`),
    s('In pixels', r`u / (\mathrm{mm/px})`),
  ],
  'gauge-rr': [
    s('Gauge variation', r`\mathrm{GRR} = \sqrt{\mathrm{EV}^2 + \mathrm{AV}^2}`),
    s('Share of the tolerance', r`\%T = \dfrac{6\,\mathrm{GRR}}{T} \times 100`),
    s('Distinct categories', r`\mathrm{ndc} = \left\lfloor 1.41 \dfrac{\mathrm{PV}}{\mathrm{GRR}} \right\rfloor`),
  ],
  'throughput': [
    s('Cycle time', r`t_c = t_\text{exp} + t_\text{proc} + t_\text{io}`),
    s('Parts per hour', r`P = \dfrac{3600\ \mathrm{s}}{t_c} \, k`),
    s('Exposure share of the cycle', r`\dfrac{t_\text{exp}}{t_c}`),
  ],
  'inspection-roi': [
    s('Saving per part', r`s = \dfrac{t_\text{man} - t_\text{auto}}{3600} \, c`),
    s('Annual saving', r`S = s \, N`),
    s('Investment', r`I = C_\text{sys} + h_\text{setup} \, c`),
    s('Payback', r`t_\text{pb} = 12 \, \dfrac{I}{S}\ \text{months}`),
  ],
};
