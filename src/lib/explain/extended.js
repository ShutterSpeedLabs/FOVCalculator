/* "Show working" steps for the extended tools (pages/tools/[slug].astro).
   The renderer in scripts/tool-extra.js supplies one numeric line per step. */
const s = (what, tex) => ({ what, tex });
const r = String.raw;

export const EXTENDED_EXPLAIN = {
  'optimal-aperture': [
    s('Pixel-matched f-number', r`N_\text{px} = \dfrac{p}{2.44\,\lambda}`),
    s('Airy diameter at the recommended stop', r`d_\text{Airy} = 2.44\,\lambda\,N \le p`),
    s('Depth of field there (c = p)', r`H = \dfrac{f^2}{N c} + f, \quad \mathrm{DoF} = s_\text{far} - s_\text{near}`),
  ],
  'rolling-shutter': [
    s('Angular rate', r`\omega = \dot\theta \cdot \dfrac{\pi}{180} \cdot 1000\ \mathrm{mrad/s}`),
    s('Pan during the readout', r`\Delta\theta = \omega \, t_r`),
    s('Skew in pixels', r`n = \dfrac{\Delta\theta}{\mathrm{IFOV}}, \quad \mathrm{IFOV} = \dfrac{p}{f}`),
    s('Fastest pan for < 1 px skew', r`\dot\theta_\text{max} = \dfrac{\mathrm{IFOV}}{t_r}`),
  ],
  'bit-depth': [
    s('Quantisation step', r`q = \dfrac{\mathrm{FW}}{2^N}`),
    s('Quantisation noise', r`\sigma_q = \dfrac{q}{\sqrt{12}}`),
    s('Noise floor', r`\sigma_0 = \sqrt{\sigma_r^2 + \sigma_q^2}`),
    s('Effective bits', r`N_\text{eff} = \log_2 \dfrac{\mathrm{FW}}{\sigma_0}`),
    s('SQNR of a full-scale sine', r`\mathrm{SQNR} = 6.02\,N + 1.76\ \mathrm{dB}`),
  ],
  'pixel-binning': [
    s('Effective pitch', r`p' = m \, p`),
    s('Binned resolution', r`N_x' \times N_y' = \lceil N_x/m \rceil \times \lceil N_y/m \rceil`),
    s('IFOV of a binned pixel', r`\mathrm{IFOV}' = \dfrac{p'}{f}`),
    s('Raw data rate', r`R = N_x' N_y' \, b \, f_\text{fps}`),
  ],
  'cra-mismatch': [
    s('Mismatch', r`\Delta = |\mathrm{CRA}_\text{lens} - \mathrm{CRA}_\text{sensor}|`),
    s('Relative illumination', r`E/E_0 \approx \cos^4\Delta`),
    s('Signal loss at the corner', r`1 - \cos^4\Delta`),
  ],
  'ttp-curves': [
    s('Instantaneous field of view', r`\mathrm{IFOV} = \dfrac{p}{f}`),
    s('Detection R50 (n = 1)', r`R_{50} = \dfrac{\mathrm{CD}}{2\,n\,\mathrm{IFOV}}`),
    s('Recognition R50 (n = 3)', r`R_{50} = \dfrac{\mathrm{CD}}{2 \cdot 3\,\mathrm{IFOV}}`),
    s('Identification R50 (n = 6)', r`R_{50} = \dfrac{\mathrm{CD}}{2 \cdot 6\,\mathrm{IFOV}}`),
    s('P(detect) at the System range', r`P(R) = \dfrac{1}{1 + (R/R_{50})^{4.5}}`),
  ],
  'thermal-contrast': [
    s('Atmospheric transmittance', r`\tau = e^{-\sigma_a R}`),
    s('Apparent target exitance', r`M_t = \tau\left[\varepsilon\sigma T_t^4 + (1-\varepsilon)\sigma T_\text{amb}^4\right] + (1-\tau)\sigma T_\text{atm}^4`),
    s('Apparent background exitance', r`M_b = \tau\,\sigma T_b^4 + (1-\tau)\sigma T_\text{atm}^4`),
    s('Apparent contrast', r`\Delta T_\text{app} = \sqrt[4]{M_t/\sigma} - \sqrt[4]{M_b/\sigma}`),
  ],
  'turbulence': [
    s('Wavenumber', r`k = \dfrac{2\pi}{\lambda}`),
    s('Fried parameter', r`r_0 = \left(0.423\,k^2\,C_n^2\,L\right)^{-3/5}`),
    s('Seeing blur', r`\theta_s = 0.98\,\dfrac{\lambda}{r_0}`),
    s('Seeing in pixels', r`n_s = \dfrac{\theta_s}{\mathrm{IFOV}}`),
    s('With diffraction, in quadrature', r`n = \dfrac{\sqrt{\theta_s^2 + (1.22\lambda/D)^2}}{\mathrm{IFOV}}`),
  ],
  'spectral-bands': [
    s('Visible', r`\tau = e^{-\sigma_\text{vis}\, h \, R}`),
    s('SWIR', r`\tau = e^{-\sigma_\text{SWIR}\, h \, R}`),
    s('MWIR', r`\tau = e^{-\sigma_\text{MWIR}\, h \, R}`),
    s('LWIR', r`\tau = e^{-\sigma_\text{LWIR}\, h \, R}`),
  ],
  'laser-safety': [
    s('Spot diameter', r`d = \theta R`),
    s('On-axis irradiance', r`E = \dfrac{P\,\tau}{\pi d^2 / 4}`),
    s('Ratio to the MPE', r`E / \mathrm{MPE}`),
    s('Nominal ocular hazard distance', r`\mathrm{NOHD} = \dfrac{1}{\theta}\sqrt{\dfrac{4 P \tau}{\pi\,\mathrm{MPE}}}`),
  ],
  'lidar-density': [
    s('Pulses per revolution', r`n = \dfrac{\mathrm{PRF}}{f_\text{scan}}`),
    s('Horizontal spacing', r`\Delta h = R \cdot \dfrac{2\pi}{n}`),
    s('Vertical spacing', r`\Delta v = R \cdot \dfrac{\mathrm{VFOV}}{N_\text{ch}}`),
    s('Point density', r`\rho = \dfrac{1}{\Delta h\,\Delta v}`),
  ],
  'strehl-ratio': [
    s('Strehl ratio (Maréchal)', r`S = e^{-(2\pi\sigma)^2}`),
    s('Approximate peak-to-valley', r`\mathrm{PV} \approx 4\sigma`),
    s('Diffraction-limited criterion', r`\sigma \le \lambda/14 \;\Leftrightarrow\; S \ge 0.8`),
  ],
  'stereo-depth': [
    s('Disparity at the range', r`d = \dfrac{f B}{Z}, \quad n = \dfrac{d}{p}`),
    s('Depth error', r`\delta Z = \dfrac{Z^2}{f B}\,\delta d`),
    s('Relative error', r`\delta Z / Z`),
  ],
  'swap-budget': [
    s('Transmitter average', r`\bar P_\text{tx} = P_\text{tx}\,D`),
    s('Cooler electrical power', r`P_\text{cool} = \dfrac{Q}{\mathrm{COP}}`),
    s('Average total power', r`P = P_\text{sensor} + P_\text{proc} + \bar P_\text{tx} + P_\text{cool}`),
    s('Battery life', r`t = \dfrac{E_\text{batt}}{P}`),
  ],
  'slanted-edge': [
    s('Oversampling factor', r`k = \dfrac{1}{\sin\theta}`),
    s('Sample spacing along the edge normal', r`\Delta = \sin\theta\ \mathrm{px}`),
    s('Effective pitch', r`p' = p \sin\theta`),
  ],
  'aspect-area': [
    s('View direction', r`\hat v = (\cos\epsilon\cos\phi,\ \cos\epsilon\sin\phi,\ \sin\epsilon)`),
    s('Projected area', r`A = WH|v_x| + LH|v_y| + LW|v_z|`),
    s('Effective critical dimension', r`\mathrm{CD} = \sqrt{A}`),
    s('Fraction of the maximum', r`A \big/ \sqrt{(WH)^2 + (LH)^2 + (LW)^2}`),
  ],
  'ttp-range': [
    s('Target contrast at the range', r`\Delta T(R) = \Delta T_0 e^{-\sigma R}\ \ \text{or}\ \ C(R) = C_0\,e^{-\sigma R}`),
    s('System threshold', r`\mathrm{MRT}(\nu)\ \ \text{or}\ \ \mathrm{CTF}_\text{sys} = \min\!\left(1, \dfrac{\mathrm{CTF}_\text{eye}(\nu/\mathrm{SMAG})}{\mathrm{MTF}_\text{sys}(\nu)}\right)`),
    s('TTP metric (up to Nyquist)', r`\mathrm{TTP} = \int \sqrt{\dfrac{C_\text{tgt}}{\mathrm{threshold}(\nu)}}\,d\nu`),
    s('Resolvable cycles on the target', r`V = \dfrac{\sqrt{A_\text{tgt}}\cdot \mathrm{TTP}}{R}`),
    s('Task probability (TTPF)', r`P = \dfrac{(V/V_{50})^{E}}{1 + (V/V_{50})^{E}},\quad E = 1.51 + 0.24\,\dfrac{V}{V_{50}}`),
    s('Range at 50 % probability', r`V(R_{50}) = V_{50}`),
  ],
  'niirs-giqe': [
    s('Geometric-mean GSD', r`\mathrm{GSD} = \sqrt{R\,\mathrm{IFOV}\cdot \dfrac{R\,\mathrm{IFOV}}{\cos\theta}}`),
    s('NIIRS by GIQE 5', r`N = 4.274 - 3.32\log\mathrm{GSD} + 3.32\,(1 - e^{-1.9/\mathrm{SNR}})\log\mathrm{RER} - 2(\log\mathrm{RER})^4 - \dfrac{1.8}{\mathrm{SNR}}`),
    s('NIIRS by GIQE 4 (GSD in inches)', r`N = 10.251 - a\log\mathrm{GSD} + b\log\mathrm{RER} - 0.656\,H - 0.344\,\dfrac{G}{\mathrm{SNR}}`),
    s('Range for NIIRS 6 (GSD ∝ R)', r`R_6 = R \cdot 10^{(N - 6)/3.32}`),
  ],
  'netd-detector': [
    s('Band radiance contrast', r`\dfrac{\partial L}{\partial T} = \int_{\lambda_1}^{\lambda_2} \dfrac{\partial L_\lambda}{\partial T}\,d\lambda`),
    s('Noise bandwidth', r`\Delta f = \dfrac{1}{2\,t_\text{int}}`),
    s('Detector area', r`A_d = p^2`),
    s('NETD', r`\mathrm{NETD} = \dfrac{4N^2\sqrt{\Delta f}}{\pi\,\tau\,\sqrt{A_d}\,D^*\,\partial L/\partial T}`),
  ],
  'athermalization': [
    s('Thermal glass constant', r`\mathrm{TGC} = \alpha_L - \dfrac{dn/dT}{n - 1}`),
    s('Lens focal shift', r`\delta f = f\,\Delta T\,\mathrm{TGC}`),
    s('Housing shift of the detector', r`\delta h = f\,\Delta T\,\alpha_H`),
    s('Net defocus', r`\delta = \delta f - \delta h`),
    s('Depth of focus', r`\pm 2\lambda N^2`),
  ],
  'gsd-footprint': [
    s('Slant range', r`R = \dfrac{H}{\cos\theta}`),
    s('GSD across the line of sight', r`\mathrm{GSD}_\perp = R\,\mathrm{IFOV}`),
    s('GSD along the range', r`\mathrm{GSD}_\parallel = \dfrac{R\,\mathrm{IFOV}}{\cos\theta}`),
    s('Swath width', r`w = 2R\tan\dfrac{\mathrm{HFOV}}{2}`),
  ],
  'los-stability': [
    s('RSS line-of-sight jitter', r`\sigma = \sqrt{\textstyle\sum \sigma_i^2}`),
    s('Fraction of the IFOV', r`\sigma / \mathrm{IFOV}, \quad \mathrm{IFOV} = p/f`),
    s('Jitter MTF at Nyquist', r`M = \exp\!\left(-2\pi^2\sigma^2\nu_N^2\right), \ \nu_N = \dfrac{1}{2\,\mathrm{IFOV}}`),
  ],
  'latency-budget': [
    s('Glass-to-glass latency', r`t = \tfrac{1}{2}t_\text{exp} + t_\text{read} + t_\text{ISP} + t_\text{enc} + t_\text{link} + t_\text{dec} + t_\text{disp}`),
    s('Display contribution', r`t_\text{disp} = \dfrac{1}{2 f_\text{refresh}} + t_\text{panel}`),
    s('Pointing lag', r`\Delta\theta = \omega\,t`),
  ],
  'error-budget': [
    s('Root sum of squares', r`e_\text{RSS} = \sqrt{\textstyle\sum e_i^2}`),
    s('Worst case', r`e_\text{WC} = \textstyle\sum |e_i|`),
    s('Margin', r`\dfrac{e_\text{req} - e_\text{RSS}}{e_\text{req}}`),
  ],
};
