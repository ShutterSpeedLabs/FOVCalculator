# FOVLab release test catalogue

Generated from `qa/cases.mjs` by `npm run qa:catalogue` — do not edit by hand.
Each case is implemented by the spec named in the area heading; `npm run qa` runs them all.
Tags: **@mobile** also runs on a phone viewport · **@chromium-only** skipped in Firefox/WebKit.

| Area | Cases | Spec |
|---|---|---|
| Pages & navigation | 6 | `qa/specs/pages.spec.mjs` |
| Range calculator | 20 | `qa/specs/calculator.spec.mjs` |
| Features | 24 | `qa/specs/features.spec.mjs` |
| Inputs (fuzzing) | 2 | `qa/specs/inputs.spec.mjs` |
| Layout & accessibility | 5 | `qa/specs/pages.spec.mjs` |
| Physics reference values | 12 | `qa/physics/reference.test.mjs` |
| Golden outputs | 70 | `qa/specs/golden.spec.mjs` |

## Pages & navigation

| ID | Test | Steps | Expected | Tags |
|---|---|---|---|---|
| P-01 | Every page loads without errors | Open every static page and every tool page. | HTTP 200, exactly one <h1>, no console errors or uncaught exceptions. | @mobile |
| P-02 | Unknown URL serves the 404 page | Open /does-not-exist/. | HTTP 404 and an <h1> containing "404". |  |
| P-03 | Primary navigation works | Click Calculator, Tools, Industrial, Report and Method in the header. | Each link opens its page and is marked aria-current="page". | @mobile |
| P-04 | SEO metadata on every page | Read <title>, meta description and canonical link on every page. | All present, non-empty; titles unique. |  |
| P-05 | Every tool renders complete outputs | Open every tool page with default inputs. | Every result card, table cell and "Show working" step is filled; no "NaN", "undefined", "[object Object]" anywhere. | @mobile |
| P-06 | Tool cards link to live pages | Collect every tool-card link on /tools/ and /industrial/. | Every link returns HTTP 200; the /tools/ hub lists every catalog tool. |  |

## Range calculator

| ID | Test | Steps | Expected | Tags |
|---|---|---|---|---|
| C-01 | Resolution buttons | Click each array-resolution button. | Button becomes selected, URL res= updates, the FOV table changes. |  |
| C-02 | Pixel-pitch buttons | Click each pitch button. | Button becomes selected, URL pitch= updates, IFOV in the FOV table changes. |  |
| C-03 | Custom resolution validation | Choose Custom resolution; type "abc", then "800x600". | "abc" shows an error and a warning instead of results; "800x600" clears the error and computes. |  |
| C-04 | Custom pitch validation | Choose Custom pitch; type 0.01, 150, then "12 1/2". | Out-of-range values show an error; the fraction 12 1/2 is accepted (12.5 µm). |  |
| C-05 | Lens selection: select all / clear all | Click "Select all", then "Clear all". | All lens chips checked → one FOV row per lens; none → warning "select at least one lens". |  |
| C-06 | Add and remove a custom focal length | Type "35 1/2" and Add; then remove the chip with ×. | A 35.5 mm chip appears selected with its own FOV row; removing it removes the row. |  |
| C-07 | Targets and custom target size | Select each target chip; select Custom with size "abc", then 3. | Each target adds rows; invalid custom size shows an error; 3 m is accepted. |  |
| C-08 | Criteria model switch | Switch STANAG ↔ Johnson legacy. | Hints and the summary change (1/3/6 vs 1/4/6.4 line pairs); recognition line pairs in the criteria table change 3 ↔ 4. |  |
| C-09 | Probability 50 / 70 / 90 % | Click each probability. | Selected value is highlighted; for every task R90 < R70 < R50. |  |
| C-10 | Task set D/R/I ↔ D/O/R/I | Switch task set. | D/O/R/I adds an Orientation row to the criteria table and a column to the range table. |  |
| C-11 | Atmosphere options | Click every atmosphere option; Custom with 0.05 then 3.5 km. | Summary transmission changes for each; custom 0.05 shows an error; 3.5 gives σ = 1.118 km⁻¹. |  |
| C-12 | ΔT₀ and background steppers | Click + and − on ΔT₀ and background. | Values change by the step (0.1 K / 1 K) and ranges recompute. |  |
| C-13 | Measured MRTD table | Switch MRTD method to Measured; make a ΔT decrease with frequency. | A warning about non-decreasing MRTD appears instead of results. |  |
| C-14 | NETD validation and MRTD generation | Type NETD 0, then 0.03 and click Generate. | NETD 0 shows an error; 0.03 regenerates both MRTD tables and ranges change. |  |
| C-15 | Shareable URL round trip | Configure several options, copy the URL, open it in a new page. | All selections and values are restored and the results are identical. |  |
| C-16 | CSV export | Click CSV. | A file fov-dri-range-matrix.csv downloads with a header and one row per target × lens × task. |  |
| C-17 | Range overview for all targets | Select 2 targets × 2 lenses; switch the overview to one target. | All targets: 12 bars (D/R/I); single target: 6; choice saved in URL (ct). |  |
| C-18 | STANAG report card | Read the report card. | Detection > recognition > identification; transmission and FOV shown. |  |
| C-19 | Physics sanity | Compare ranges: longer lens, bigger target, worse atmosphere. | Longer lens and bigger target increase range; fog decreases it. |  |
| C-20 | Calculator remembers last configuration | Open with a configuration URL, then open the calculator without a query. | The last configuration is restored. |  |

## Features

| ID | Test | Steps | Expected | Tags |
|---|---|---|---|---|
| F-01 | Header search | Press /, type "etendue", Enter; press Ctrl+K then Escape. | Dialog opens with task suggestions; typing filters; Enter opens Étendue; Escape closes. | @mobile |
| F-02 | Tools hub filter | Type "laser"; click a category chip; type "zzzz". | Fewer cards; URL q=/cat= update; empty message for no match. | @mobile |
| F-03 | Theme toggle persists | Click light, reload, open another page; click dark. | data-theme follows the click and survives reloads and navigation. | @mobile |
| F-04 | Light theme survives forced dark mode | Launch Chromium with forced dark, choose light. | Rendered background is light (not repainted dark). | @chromium-only |
| F-05 | Share copies the page URL | Click Share. | Clipboard contains the current URL including its query. | @chromium-only |
| F-06 | PDF button prints | Click PDF. | window.print() is called. |  |
| F-07 | System configuration is shared | Set System focal 50 on one tool; open another tool. | Derived IFOV line updates; the other tool shows focal 50. |  |
| F-08 | Sensor and lens presets | Pick Boson 640 and 75 mm presets; then edit pitch. | System fields fill; source note shown; editing switches the preset to Custom. |  |
| F-09 | Per-tool settings persist; URL wins | Change a tool input, reload; open the tool with a different value in the URL. | Reload keeps the value; the URL value overrides the saved one. |  |
| F-10 | Projects: save, open, export, import, delete | Save a project, change inputs, open it; export and re-import it; delete it. | Opening restores inputs; export downloads JSON that re-imports; delete removes it. |  |
| F-11 | A/B comparison | Pin as A, change an input, Restore A, Clear. | Table shows A, B and % change; restore puts A back; clear hides the panel. |  |
| F-12 | Requirements & margins | Add a requirement on a result; make it fail; reload. | Card shows ✓/✗ badge with margin; the requirement survives reload. |  |
| F-13 | Sensitivity analysis | Run sensitivity on mm per pixel (FOV solver). | Tornado chart; elasticities ≈ +1 (pitch, distance) and −1 (focal); inputs restored. |  |
| F-14 | Monte Carlo analysis | Run 200 samples with a limit. | Histogram; mean within 3 % of nominal; yield in %; inputs restored. |  |
| F-15 | Trade space | Run an 8×8 trade; click a cell. | 64 cells; clicking loads that design into the inputs. |  |
| F-16 | Show working | Open the panel on a tool; reload. | Every step shows numbers; the panel remembers it was open. |  |
| F-17 | Teaching tools toggle and random problem | Show teaching tools; click New random problem. | Panel appears; results change. |  |
| F-18 | Worksheet with answer key | Generate a 3-problem worksheet. | 3 problems + 3 answer-key sections with working; inputs restored afterwards. |  |
| F-19 | Student assignment link | Open ?teach=1; answer one right and one wrong; reveal. Then ?teach=1&explore=1. | Givens locked; ✓/✗ and score; reveal shows results; explore leaves inputs editable. |  |
| F-20 | Design-review report | Use two tools with a requirement; open /report/; download Word. | Compliance summary, one section per tool in catalog order, .doc download named from the cover. |  |
| F-21 | Analysis on the range calculator | Add a requirement on STANAG identification range; run sensitivity. | Badge on the report card; focal length has positive elasticity, NETD negative. |  |
| F-22 | Keyboard operation | Arrow keys in a segmented control; Tab through the header. | Arrow moves selection with a roving tabindex; focus is visible. |  |
| F-23 | TTP model switch | Switch the TTP tool to the CTF chain; dim the display; add turbulence. | R50 changes; dimmer display and stronger turbulence shorten it. |  |
| F-24 | Offline (service worker) | Visit a page, go offline, reload. | The page still loads from the service worker. | @chromium-only |

## Inputs (fuzzing)

| ID | Test | Steps | Expected | Tags |
|---|---|---|---|---|
| I-01 | Edge values on every numeric input | On every tool, set each numeric input to 0, −1, 1e-9, 1e9, empty and "abc". | No JS errors; no NaN/undefined/[object Object] in any result, table or working step. |  |
| I-02 | Every select option | On every tool, choose every option of every select. | Outputs stay complete and sane for every option. |  |

## Layout & accessibility

| ID | Test | Steps | Expected | Tags |
|---|---|---|---|---|
| L-01 | No horizontal overflow on phones | Open every page at phone width. | Page width ≤ viewport width (no sideways scrolling). | @mobile |
| L-02 | Every form control has an accessible name | Inspect every input/select/textarea on every page. | Each has a <label for>, aria-label or aria-labelledby. |  |
| L-03 | Buttons and images are named | Inspect every button and image. | Every button has text or aria-label; every <img> has alt. |  |
| L-04 | Heading and dialog structure | Inspect headings and dialogs on every page. | One <h1>; every <dialog> has an accessible name. |  |
| L-05 | Print layout | Emulate print media on a tool page. | Input console and header are hidden; results remain visible. |  |

## Physics reference values

| ID | Test | Steps | Expected | Tags |
|---|---|---|---|---|
| X-01 | FOV, IFOV and mm/px geometry | node --test qa/physics | Matches hand-calculated values. |  |
| X-02 | Diffraction: Airy disk and image-plane cut-off | node --test qa/physics | Airy = 2.44λN, cut-off = 1/(λN). |  |
| X-03 | Thin lens and depth of field | node --test qa/physics | Textbook values for image distance, magnification and hyperfocal distance. |  |
| X-04 | Planck and band radiance | node --test qa/physics | Wien peak 9.66 µm at 300 K; σT⁴ total; band contrast magnitudes. |  |
| X-05 | SNR and dynamic range | node --test qa/physics | Shot/read/dark noise budget and DR in dB match hand calculation. |  |
| X-06 | Atmosphere (Koschmieder) | node --test qa/physics | σ = 3.912/V; τ = e^(−σR). |  |
| X-07 | STANAG range intersection | node --test qa/physics | ΔT₀e^(−σR) equals MRTDav(nR/H) at the solved range; fast MRTDav equals bisection. |  |
| X-08 | MTF components | node --test qa/physics | Diffraction MTF at v = 0.5 and detector sinc at Nyquist match closed forms. |  |
| X-09 | GIQE 4/5, NETD, athermalization | node --test qa/physics | Published-coefficient hand calculations. |  |
| X-10 | TTP probability function | node --test qa/physics | TTPF(V = V50) = 0.5 with E = 1.51 + 0.24·V/V50. |  |
| X-11 | Machine-vision formulas | node --test qa/physics | Gauge R&R (6σ), USAF 1951, ROI payback, line-scan rate. |  |
| X-12 | Number formatting and answer checking | node --test qa/physics | formatNumber and checkAnswer behave as documented. |  |

## Golden outputs

Every result card, table cell and "Show working" step is compared with the recorded value (numbers within 0.2 % or one unit in the last shown digit, to allow for browser rounding).
Open any URL below on the site and you should see exactly the recorded values in `qa/golden/<file>`.

| Golden file | Page | Input sets (open these URLs) |
|---|---|---|
| `calculator.json` | EO/IR range performance (`/`) — 365 values | `/`<br>`?res=640x512&pitch=17&fl=25,50,100&t=HumanHeight,SmallVehicle,Stanag&mode=stanag&p=70&tsk=dori&mm=calculated&netd=0.04&atm=10&dt0=2&bg=288`<br>`?res=1280x1024&pitch=12&fl=35,75&t=HumanWidth,Custom&ts=1.2&mode=legacy&p=90&tsk=dri&mm=calculated&netd=0.05&atm=off&dt0=3&bg=300`<br>`?res=384x288&pitch=10&fl=13,70&t=Stanag&mode=stanag&p=50&tsk=dri&mm=calculated&netd=0.08&atm=custom&vis=3.5&dt0=1.5&bg=290` |
| `industrial__accuracy-planner.json` | Measurement accuracy planner (`/industrial/accuracy-planner/`) — 69 values | `industrial/accuracy-planner/`<br>`industrial/accuracy-planner/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&ap-wd=750&ap-subpx=0.15&ap-edges=6&ap-tol=0.015`<br>`industrial/accuracy-planner/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&ap-wd=300&ap-subpx=0.06&ap-edges=2&ap-tol=0.006` |
| `industrial__calibration-budget.json` | Calibration uncertainty (`/industrial/calibration-budget/`) — 78 values | `industrial/calibration-budget/`<br>`industrial/calibration-budget/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&cal-mmpx=0.075&cal-target=7.5&cal-resid=0.75&cal-points=6&cal-repeat=0.15`<br>`industrial/calibration-budget/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&cal-mmpx=0.03&cal-target=3&cal-resid=0.3&cal-points=2&cal-repeat=0.06` |
| `industrial__chromatic-aberration.json` | Chromatic aberration (`/industrial/chromatic-aberration/`) — 57 values | `industrial/chromatic-aberration/`<br>`industrial/chromatic-aberration/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&ca-lateral=4.5&ca-field=8`<br>`industrial/chromatic-aberration/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&ca-lateral=1.8&ca-field=3` |
| `industrial__close-up-rings.json` | Close-up rings (`/industrial/close-up-rings/`) — 96 values | `industrial/close-up-rings/`<br>`industrial/close-up-rings/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&cr-dist=750&cr-ring=15`<br>`industrial/close-up-rings/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&cr-dist=300&cr-ring=6` |
| `industrial__colour-pipeline.json` | Colour pipeline (`/industrial/colour-pipeline/`) — 96 values | `industrial/colour-pipeline/`<br>`industrial/colour-pipeline/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&cp-bayer=BGGR&cp-illum=7500&cp-qer=0.675&cp-qeg=0.825&cp-qeb=0.525`<br>`industrial/colour-pipeline/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&cp-bayer=GBRG&cp-illum=3000&cp-qer=0.27&cp-qeg=0.33&cp-qeb=0.21` |
| `industrial__defect-detectability.json` | Defect detectability (`/industrial/defect-detectability/`) — 84 values | `industrial/defect-detectability/`<br>`industrial/defect-detectability/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&def-size=0.75&def-wd=750&def-contrast=30&def-signal=1500&def-noise=30`<br>`industrial/defect-detectability/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&def-size=0.3&def-wd=300&def-contrast=12&def-signal=600&def-noise=10` |
| `industrial__distortion-vignetting.json` | Distortion & vignetting (`/industrial/distortion-vignetting/`) — 81 values | `industrial/distortion-vignetting/`<br>`industrial/distortion-vignetting/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&dv-dist=3&dv-halfpx=1500&dv-imgh=15`<br>`industrial/distortion-vignetting/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&dv-dist=1.2&dv-halfpx=600&dv-imgh=6` |
| `industrial__encoder-sync.json` | Encoder sync (`/industrial/encoder-sync/`) — 93 values | `industrial/encoder-sync/`<br>`industrial/encoder-sync/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&en-ppr=150&en-px=75`<br>`industrial/encoder-sync/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&en-ppr=60&en-px=30` |
| `industrial__filter-selector.json` | Optical filter selector (`/industrial/filter-selector/`) — 108 values | `industrial/filter-selector/`<br>`industrial/filter-selector/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&flt-low=750&flt-high=900&flt-signal=830&flt-nd=1.5&flt-pol=75`<br>`industrial/filter-selector/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&flt-low=300&flt-high=360&flt-signal=330&flt-nd=0.6&flt-pol=30` |
| `industrial__fov-solver.json` | FOV & working-distance solver (`/industrial/fov-solver/`) — 84 values | `industrial/fov-solver/`<br>`industrial/fov-solver/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&fs-wd=750&fs-target=150`<br>`industrial/fov-solver/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&fs-wd=300&fs-target=60` |
| `industrial__gauge-rr.json` | Gauge R&R (`/industrial/gauge-rr/`) — 81 values | `industrial/gauge-rr/`<br>`industrial/gauge-rr/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&grr-repeat=0.0075&grr-repro=0.0045&grr-tol=0.075&grr-pv=0.03`<br>`industrial/gauge-rr/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&grr-repeat=0.003&grr-repro=0.0018&grr-tol=0.03&grr-pv=0.012` |
| `industrial__height-tilt-error.json` | Height & tilt measurement error (`/industrial/height-tilt-error/`) — 96 values | `industrial/height-tilt-error/`<br>`industrial/height-tilt-error/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&ht-height=7.5&ht-tiltdeg=3&ht-feature=15&ht-wd=750`<br>`industrial/height-tilt-error/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&ht-height=3&ht-tiltdeg=1.2&ht-feature=6&ht-wd=300` |
| `industrial__illumination-fov.json` | Illuminated FOV & backlight (`/industrial/illumination-fov/`) — 66 values | `industrial/illumination-fov/`<br>`industrial/illumination-fov/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&il-fov=150&il-obj=300&il-back=450&il-angle=45`<br>`industrial/illumination-fov/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&il-fov=60&il-obj=120&il-back=180&il-angle=20` |
| `industrial__inspection-roi.json` | Inspection ROI (`/industrial/inspection-roi/`) — 84 values | `industrial/inspection-roi/`<br>`industrial/inspection-roi/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&roi-manual=90&roi-auto=15&roi-cost=75&roi-setup=6&roi-system=7500&roi-parts=15000`<br>`industrial/inspection-roi/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&roi-manual=36&roi-auto=6&roi-cost=30&roi-setup=2&roi-system=3000&roi-parts=6000` |
| `industrial__interface-bandwidth.json` | Interface bandwidth (`/industrial/interface-bandwidth/`) — 69 values | `industrial/interface-bandwidth/`<br>`industrial/interface-bandwidth/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&ib-iface=usb3&ib-depth=16&ib-fps=45`<br>`industrial/interface-bandwidth/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&ib-iface=coaxpress&ib-depth=10&ib-fps=18` |
| `industrial__laser-triangulation.json` | Laser triangulation (`/industrial/laser-triangulation/`) — 84 values | `industrial/laser-triangulation/`<br>`industrial/laser-triangulation/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&lt-wd=300&lt-line=90&lt-tri=45`<br>`industrial/laser-triangulation/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&lt-wd=120&lt-line=35&lt-tri=18` |
| `industrial__led-strobe.json` | LED strobe pulse (`/industrial/led-strobe/`) — 96 values | `industrial/led-strobe/`<br>`industrial/led-strobe/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&ls-pulse=150&ls-freq=150&ls-peak=150&ls-speed=1500&ls-mmpx=0.15`<br>`industrial/led-strobe/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&ls-pulse=60&ls-freq=60&ls-peak=60&ls-speed=600&ls-mmpx=0.06` |
| `industrial__lens-sensor.json` | Lens–sensor compatibility (`/industrial/lens-sensor/`) — 84 values | `industrial/lens-sensor/`<br>`industrial/lens-sensor/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&lx-circle=16.5&lx-mount=26.25&lx-flange=26.25`<br>`industrial/lens-sensor/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&lx-circle=6.6&lx-mount=10.5&lx-flange=10.5` |
| `industrial__line-scan.json` | Line-scan rate & data rate (`/industrial/line-scan/`) — 81 values | `industrial/line-scan/`<br>`industrial/line-scan/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&ln-speed=150&ln-px=75&ln-depth=14`<br>`industrial/line-scan/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&ln-speed=60&ln-px=30&ln-depth=10` |
| `industrial__mm-per-px.json` | Magnification & mm/px (`/industrial/mm-per-px/`) — 84 values | `industrial/mm-per-px/`<br>`industrial/mm-per-px/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&mp-dist=750&mp-object=75`<br>`industrial/mm-per-px/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&mp-dist=300&mp-object=30` |
| `industrial__occlusion.json` | Occlusion check (`/industrial/occlusion/`) — 93 values | `industrial/occlusion/`<br>`industrial/occlusion/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&occ-depth=15&occ-opening=30&occ-angle=68`<br>`industrial/occlusion/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&occ-depth=6&occ-opening=12&occ-angle=27` |
| `industrial__polarisation.json` | Polarisation & glare (`/industrial/polarisation/`) — 132 values | `industrial/polarisation/`<br>`industrial/polarisation/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&pol-i0=150&pol-i45=75&pol-i90=2&pol-i135=75`<br>`industrial/polarisation/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&pol-i0=60&pol-i45=30&pol-i90=1&pol-i135=30` |
| `industrial__resolution-selector.json` | Resolution selector (`/industrial/resolution-selector/`) — 81 values | `industrial/resolution-selector/`<br>`industrial/resolution-selector/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&rsel-fov=150&rsel-feature=0.15&rsel-pxper=4.5`<br>`industrial/resolution-selector/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&rsel-fov=60&rsel-feature=0.06&rsel-pxper=1.8` |
| `industrial__telecentric-range.json` | Telecentric range (`/industrial/telecentric-range/`) — 69 values | `industrial/telecentric-range/`<br>`industrial/telecentric-range/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&tr-fnum=6&tr-mag=0.75&tr-residual=1.5`<br>`industrial/telecentric-range/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&tr-fnum=2.4&tr-mag=0.3&tr-residual=0.6` |
| `industrial__telecentric-vs-entocentric.json` | Telecentric vs entocentric (`/industrial/telecentric-vs-entocentric/`) — 93 values | `industrial/telecentric-vs-entocentric/`<br>`industrial/telecentric-vs-entocentric/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&tce-height=15&tce-fov=150`<br>`industrial/telecentric-vs-entocentric/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&tce-height=6&tce-fov=60` |
| `industrial__thermal-expansion.json` | Thermal expansion (`/industrial/thermal-expansion/`) — 93 values | `industrial/thermal-expansion/`<br>`industrial/thermal-expansion/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&te-length=150&te-dt=15&te-material=16`<br>`industrial/thermal-expansion/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&te-length=60&te-dt=6&te-material=1.2` |
| `industrial__throughput.json` | Throughput & cycle time (`/industrial/throughput/`) — 75 values | `industrial/throughput/`<br>`industrial/throughput/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&tp-exp=7500&tp-proc=30&tp-trans=8&tp-parts=2`<br>`industrial/throughput/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&tp-exp=3000&tp-proc=12&tp-trans=3&tp-parts=1` |
| `industrial__trigger-timing.json` | Trigger & timing (`/industrial/trigger-timing/`) — 96 values | `industrial/trigger-timing/`<br>`industrial/trigger-timing/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&tg-lat=150&tg-jit=15&tg-delay=30&tg-wd=750&tg-speed=1500&tg-exp=150`<br>`industrial/trigger-timing/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&tg-lat=60&tg-jit=6&tg-delay=10&tg-wd=300&tg-speed=600&tg-exp=60` |
| `industrial__usaf-1951.json` | USAF 1951 resolution (`/industrial/usaf-1951/`) — 114 values | `industrial/usaf-1951/`<br>`industrial/usaf-1951/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&u-g=3&u-e=5&u-mag=1.5`<br>`industrial/usaf-1951/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&u-g=1&u-e=2&u-mag=0.6` |
| `tools__aspect-area.json` | Projected area vs aspect (`/tools/aspect-area/`) — 96 values | `tools/aspect-area/`<br>`tools/aspect-area/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&aa-length=9&aa-width=3.75&aa-height=3&aa-azimuth=68&aa-elevation=2`<br>`tools/aspect-area/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&aa-length=3.6&aa-width=1.5&aa-height=1.2&aa-azimuth=27&aa-elevation=1` |
| `tools__athermalization.json` | Athermalization (`/tools/athermalization/`) — 117 values | `tools/athermalization/`<br>`tools/athermalization/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&at-lens=si&at-housing=ti&at-dt=60&at-fnum=1.8`<br>`tools/athermalization/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&at-lens=bk7&at-housing=invar&at-dt=25&at-fnum=0.72` |
| `tools__atmosphere.json` | Atmospheric transmission (`/tools/atmosphere/`) — 24 values | `tools/atmosphere/`<br>`tools/atmosphere/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&atm-vis=34.5&atm-target-tau=0.75`<br>`tools/atmosphere/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&atm-vis=13.8&atm-target-tau=0.3` |
| `tools__bit-depth.json` | Bit-depth & quantisation (`/tools/bit-depth/`) — 87 values | `tools/bit-depth/`<br>`tools/bit-depth/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&bd-bits=16&bd-well=30000&bd-read=7.5`<br>`tools/bit-depth/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&bd-bits=8&bd-well=12000&bd-read=3` |
| `tools__blackbody.json` | Blackbody & band radiance (`/tools/blackbody/`) — 33 values | `tools/blackbody/`<br>`tools/blackbody/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&bb-temp=450&bb-l1=12&bb-l2=18`<br>`tools/blackbody/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&bb-temp=180&bb-l1=4.8&bb-l2=7.2` |
| `tools__cra-mismatch.json` | Chief-ray angle mismatch (`/tools/cra-mismatch/`) — 84 values | `tools/cra-mismatch/`<br>`tools/cra-mismatch/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&cm-lens=22.5&cm-sensor=18`<br>`tools/cra-mismatch/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&cm-lens=9&cm-sensor=7.2` |
| `tools__data-rate.json` | Data rate & storage (`/tools/data-rate/`) — 30 values | `tools/data-rate/`<br>`tools/data-rate/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&dr-depth=14&dr-fps=45&dr-compression=1.5&dr-overhead=2&dr-duration=90`<br>`tools/data-rate/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&dr-depth=10&dr-fps=18&dr-compression=1&dr-overhead=1&dr-duration=36` |
| `tools__diffraction.json` | Diffraction & resolution (`/tools/diffraction/`) — 39 values | `tools/diffraction/`<br>`tools/diffraction/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&diff-fnumber=3`<br>`tools/diffraction/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&diff-fnumber=1.2` |
| `tools__dof.json` | Depth of field & focus (`/tools/dof/`) — 30 values | `tools/dof/`<br>`tools/dof/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&dof-focus=7.5&dof-fnumber=3&dof-coc=45`<br>`tools/dof/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&dof-focus=3&dof-fnumber=1.2&dof-coc=18` |
| `tools__error-budget.json` | Error budget builder (`/tools/error-budget/`) — 93 values | `tools/error-budget/`<br>`tools/error-budget/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&eb-req=9&eb-c1=4.5&eb-c2=6&eb-c3=2.25&eb-c4=1.5&eb-c5=0.2&eb-c6=0.2`<br>`tools/error-budget/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&eb-req=3.6&eb-c1=1.8&eb-c2=2.4&eb-c3=0.9&eb-c4=0.6&eb-c5=0.1&eb-c6=0.1` |
| `tools__etendue.json` | Étendue & optical invariant (`/tools/etendue/`) — 30 values | `tools/etendue/`<br>`tools/etendue/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&et-src-area=150&et-src-angle=80&et-rx-area=80&et-rx-angle=150`<br>`tools/etendue/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&et-src-area=60&et-src-angle=30&et-rx-area=30&et-rx-angle=60` |
| `tools__exposure.json` | Exposure, SNR & dynamic range (`/tools/exposure/`) — 33 values | `tools/exposure/`<br>`tools/exposure/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&snr-signal=7500&snr-read=8&snr-dark=150&snr-exp=15&snr-well=30000`<br>`tools/exposure/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&snr-signal=3000&snr-read=3&snr-dark=60&snr-exp=6&snr-well=12000` |
| `tools__gaussian-beam.json` | Gaussian beam propagation (`/tools/gaussian-beam/`) — 33 values | `tools/gaussian-beam/`<br>`tools/gaussian-beam/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&gb-w0=1.5&gb-z=150&gb-power=1.5`<br>`tools/gaussian-beam/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&gb-w0=0.6&gb-z=60&gb-power=0.6` |
| `tools__gsd-footprint.json` | GSD & footprint (`/tools/gsd-footprint/`) — 129 values | `tools/gsd-footprint/`<br>`tools/gsd-footprint/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&gs-alt=1500&gs-look=45&gs-speed=75`<br>`tools/gsd-footprint/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&gs-alt=600&gs-look=18&gs-speed=30` |
| `tools__laser-safety.json` | Laser eye safety estimator (`/tools/laser-safety/`) — 120 values | `tools/laser-safety/`<br>`tools/laser-safety/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&ls-power=15&ls-div=1.5&ls-trans=1.35&ls-mpe=1.5`<br>`tools/laser-safety/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&ls-power=6&ls-div=0.6&ls-trans=0.54&ls-mpe=0.6` |
| `tools__latency-budget.json` | Glass-to-glass latency (`/tools/latency-budget/`) — 93 values | `tools/latency-budget/`<br>`tools/latency-budget/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&la-exp=15&la-read=12&la-isp=8&la-enc=15&la-link=30&la-dec=12&la-hz=120&la-panel=8&la-rate=15`<br>`tools/latency-budget/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&la-exp=6&la-read=5&la-isp=3&la-enc=6&la-link=12&la-dec=5&la-hz=30&la-panel=3&la-rate=6` |
| `tools__lens.json` | Lens & imaging equation (`/tools/lens/`) — 27 values | `tools/lens/`<br>`tools/lens/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&lens-object=7.5&lens-height=1.5`<br>`tools/lens/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&lens-object=3&lens-height=0.6` |
| `tools__lidar-density.json` | LiDAR point density (`/tools/lidar-density/`) — 96 values | `tools/lidar-density/`<br>`tools/lidar-density/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&ld-prf=150000&ld-scan=15&ld-channels=48&ld-vfov=45`<br>`tools/lidar-density/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&ld-prf=60000&ld-scan=6&ld-channels=19&ld-vfov=18` |
| `tools__link-budget.json` | Laser / LiDAR link budget (`/tools/link-budget/`) — 45 values | `tools/link-budget/`<br>`tools/link-budget/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&lb-peak-power=750&lb-div=1.5&lb-pulse=30&lb-trans=1&lb-target=7.5&lb-refl=0.15&lb-aperture=75&lb-snr-thresh=15&lb-qe=1&lb-read=8&lb-dark=150&lb-prf=15000&lb-navg=150&lb-wave=gaussian`<br>`tools/link-budget/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&lb-peak-power=300&lb-div=0.6&lb-pulse=12&lb-trans=0.48&lb-target=3&lb-refl=0.06&lb-aperture=30&lb-snr-thresh=6&lb-qe=0.48&lb-read=3&lb-dark=60&lb-prf=6000&lb-navg=60&lb-wave=gaussian` |
| `tools__los-stability.json` | Line-of-sight stability budget (`/tools/los-stability/`) — 84 values | `tools/los-stability/`<br>`tools/los-stability/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&lo-gimbal=30&lo-platform=45&lo-struct=15&lo-wind=15&lo-sensor=8&lo-other=8`<br>`tools/los-stability/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&lo-gimbal=12&lo-platform=18&lo-struct=6&lo-wind=6&lo-sensor=3&lo-other=3` |
| `tools__motion-blur.json` | Motion blur & stabilization (`/tools/motion-blur/`) — 30 values | `tools/motion-blur/`<br>`tools/motion-blur/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&mb-rate=15&mb-exposure=15&mb-jitter=2`<br>`tools/motion-blur/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&mb-rate=6&mb-exposure=6&mb-jitter=1` |
| `tools__mtf.json` | MTF budget (`/tools/mtf/`) — 33 values | `tools/mtf/`<br>`tools/mtf/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&mtf-fnumber=3&mtf-fill=1&mtf-blur=0.02`<br>`tools/mtf/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&mtf-fnumber=1.2&mtf-fill=0.6&mtf-blur=0.01` |
| `tools__netd-detector.json` | NETD from detector specs (`/tools/netd-detector/`) — 87 values | `tools/netd-detector/`<br>`tools/netd-detector/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&nd-dstar=150000000000&nd-fnum=6&nd-tint=7.5&nd-tau=1&nd-l1=4.5&nd-l2=7.5&nd-scene=450`<br>`tools/netd-detector/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&nd-dstar=60000000000&nd-fnum=2.4&nd-tint=3&nd-tau=0.48&nd-l1=1.8&nd-l2=3&nd-scene=180` |
| `tools__niirs-giqe.json` | NIIRS image quality (GIQE) (`/tools/niirs-giqe/`) — 108 values | `tools/niirs-giqe/`<br>`tools/niirs-giqe/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&ni-look=2&ni-rer=1.35&ni-h=1.5&ni-g=15&ni-snr=75`<br>`tools/niirs-giqe/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&ni-look=1&ni-rer=0.54&ni-h=0.9&ni-g=6&ni-snr=30` |
| `tools__optimal-aperture.json` | Optimal aperture finder (`/tools/optimal-aperture/`) — 153 values | `tools/optimal-aperture/`<br>`tools/optimal-aperture/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&oa-focus=7.5`<br>`tools/optimal-aperture/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&oa-focus=3` |
| `tools__photometry.json` | Photometry ↔ radiometry (`/tools/photometry/`) — 33 values | `tools/photometry/`<br>`tools/photometry/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&ph-wl=780&ph-lux=1500&ph-watt=1.5&ph-rad=1.5`<br>`tools/photometry/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&ph-wl=380&ph-lux=600&ph-watt=0.6&ph-rad=0.6` |
| `tools__pixel-binning.json` | Pixel binning (`/tools/pixel-binning/`) — 84 values | `tools/pixel-binning/`<br>`tools/pixel-binning/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&pb-mode=3&pb-fps=45&pb-depth=14`<br>`tools/pixel-binning/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&pb-mode=1&pb-fps=18&pb-depth=10` |
| `tools__radiometry.json` | Radiometric chain (`/tools/radiometry/`) — 33 values | `tools/radiometry/`<br>`tools/radiometry/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&rad-L=0.015&rad-fnumber=3&rad-mag=0.2&rad-tau=1&rad-qe=1&rad-exp=0.75&rad-well=15000`<br>`tools/radiometry/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&rad-L=0.006&rad-fnumber=1.2&rad-mag=0.1&rad-tau=0.48&rad-qe=0.48&rad-exp=0.3&rad-well=6000` |
| `tools__rolling-shutter.json` | Rolling-shutter distortion (`/tools/rolling-shutter/`) — 69 values | `tools/rolling-shutter/`<br>`tools/rolling-shutter/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&rs-readout=15&rs-rate=15&rs-exposure=8`<br>`tools/rolling-shutter/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&rs-readout=6&rs-rate=6&rs-exposure=3` |
| `tools__sensor.json` | Sensor format & coverage (`/tools/sensor/`) — 39 values | `tools/sensor/`<br>`tools/sensor/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&sen-circle=16.5`<br>`tools/sensor/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&sen-circle=6.6` |
| `tools__slanted-edge.json` | Slanted-edge MTF simulator (`/tools/slanted-edge/`) — 75 values | `tools/slanted-edge/`<br>`tools/slanted-edge/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&se-angle=7.5&se-sigma=1.5`<br>`tools/slanted-edge/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&se-angle=3&se-sigma=0.6` |
| `tools__spectral-bands.json` | Spectral band transmission (`/tools/spectral-bands/`) — 129 values | `tools/spectral-bands/`<br>`tools/spectral-bands/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&sb-humidity=1.5`<br>`tools/spectral-bands/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&sb-humidity=0.6` |
| `tools__stereo-depth.json` | Stereo depth error (`/tools/stereo-depth/`) — 105 values | `tools/stereo-depth/`<br>`tools/stereo-depth/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&sd-baseline=0.18&sd-accuracy=0.3&sd-range=30`<br>`tools/stereo-depth/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&sd-baseline=0.072&sd-accuracy=0.12&sd-range=12` |
| `tools__stops.json` | Stops, pupils & f-number (`/tools/stops/`) — 27 values | `tools/stops/`<br>`tools/stops/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&stops-fnumber=3&stops-mag=0.2&stops-ref=3`<br>`tools/stops/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&stops-fnumber=1.2&stops-mag=0.1&stops-ref=1.2` |
| `tools__strehl-ratio.json` | Strehl ratio & wavefront error (`/tools/strehl-ratio/`) — 93 values | `tools/strehl-ratio/`<br>`tools/strehl-ratio/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&st-rms=0.105`<br>`tools/strehl-ratio/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&st-rms=0.042` |
| `tools__swap-budget.json` | SWaP power budget (`/tools/swap-budget/`) — 54 values | `tools/swap-budget/`<br>`tools/swap-budget/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&sw-sensor=4.5&sw-processor=12&sw-transmitter=30&sw-duty=30&sw-cooling=7.5&sw-cop=3&sw-battery=300`<br>`tools/swap-budget/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&sw-sensor=1.8&sw-processor=5&sw-transmitter=12&sw-duty=10&sw-cooling=3&sw-cop=1.2&sw-battery=120` |
| `tools__thermal-contrast.json` | Thermal contrast & emissivity (`/tools/thermal-contrast/`) — 87 values | `tools/thermal-contrast/`<br>`tools/thermal-contrast/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&tc-target=465&tc-bg=432&tc-emissivity=1.425&tc-ambient=432&tc-sigma=0.3`<br>`tools/thermal-contrast/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&tc-target=186&tc-bg=173&tc-emissivity=0.57&tc-ambient=173&tc-sigma=0.12` |
| `tools__ttp-curves.json` | TTP probability curves (`/tools/ttp-curves/`) — 144 values | `tools/ttp-curves/`<br>`tools/ttp-curves/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&tt-cd=2.7`<br>`tools/ttp-curves/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&tt-cd=1.08` |
| `tools__ttp-range.json` | TTP range performance (`/tools/ttp-range/`) — 120 values | `tools/ttp-range/`<br>`tools/ttp-range/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&tp-model=ctf&tp-netd=0.075&tp-cd=3.45&tp-dt0=3&tp-sigma=0.3&tp-fnum=1.8&tp-c0=0.3&tp-cmode=agc&tp-lum=50&tp-disph=230&tp-view=750&tp-eyes=1&tp-cn2=1e-14&tp-jitter=0.02&tp-task=6.5`<br>`tools/ttp-range/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&tp-model=ctf&tp-netd=0.03&tp-cd=1.38&tp-dt0=1.2&tp-sigma=0.12&tp-fnum=0.72&tp-c0=0.12&tp-cmode=agc&tp-lum=20&tp-disph=90&tp-view=300&tp-eyes=1&tp-cn2=1e-17&tp-jitter=0.01&tp-task=9` |
| `tools__turbulence.json` | Turbulence & seeing (`/tools/turbulence/`) — 99 values | `tools/turbulence/`<br>`tools/turbulence/?res=1280x1024&pitch=15&focal=50&wl=4&range=3&tb-cn2=1e-13&tb-fnumber=3`<br>`tools/turbulence/?res=320x240&pitch=17&focal=19&wl=10&range=1.2&tb-cn2=1e-15&tb-fnumber=1.2` |
