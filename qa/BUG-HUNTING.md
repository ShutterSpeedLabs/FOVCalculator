# Bug-hunting checklist (exploratory)

The automated suite checks what we know to check. Before a release, spend 20–30
minutes on these exploratory checks in a real browser. Note every finding with
page URL, steps, expected and actual result, browser and a screenshot.

## How to work

- Open DevTools (F12) → **Console** and keep it visible. Any red error is a bug.
- After each check, look at the result cards, tables and the "Show working" panel
  for `NaN`, `undefined`, `Infinity` (should be `∞`), empty values or `—` where a number is expected.
- Use a fresh profile or **InPrivate/Incognito** for at least one pass (no saved data).

## 1. Numbers that are plausible but wrong

- Compare a few results with a hand calculation (a calculator is enough), e.g.
  FOV solver: FOV = sensor width × working distance / focal length.
- Change one input by ×2 and check the direction and size of the change:
  doubling focal length should halve FOV and IFOV and roughly double range;
  doubling pitch should double IFOV; a worse atmosphere should reduce range.
- Units: mm vs µm vs m vs km, mrad vs µrad vs degrees, % vs fraction. A 1000× error is a unit bug.
- The same quantity shown in two places (result card vs table vs working vs report) must agree.

## 2. Inputs

- Type with the keyboard (not only the spinner): `0`, `-5`, `0.0001`, `99999999`, `1e3`, `abc`, empty, a pasted value with spaces.
- Calculator: fractions (`35 1/2`, `3/4`), custom resolution `800 x 600`, `800×600`, invalid `800x`.
- Change the **System configuration** (top-left) on one tool, then open other tools: they should all use it.
- Pick each **sensor/lens preset**; then edit a field — the preset should switch to "Custom".

## 3. State and persistence

- Reload any tool: inputs should be kept. Copy the URL into a new window: same inputs and results.
- Projects: save, change things, open the project again; export/import a file; open a share link in another browser.
- Theme: switch dark/light, reload, open another page. Try with the OS in the other theme.
- Pin an A/B comparison, reload — it should come back in the same tab.

## 4. Analysis panel (any tool)

- Add requirements that pass and fail; check the badge on the card and the margin %.
- Run sensitivity, Monte Carlo (1000 samples) and an 8×8 trade space; after each, the
  inputs and results must be exactly as before the run.
- Click a trade-space cell: the inputs change to that design.

## 5. Layout

- Resize the window from wide to phone width; nothing should overlap or scroll sideways.
- Phone (DevTools device mode): menus, search dialog, projects dialog, tables (scroll inside), charts.
- Print preview (Ctrl+P) of a tool page, the calculator and the report.
- Zoom to 200 %: still usable.

## 6. Accessibility

- Keyboard only: Tab through a page; every control reachable, focus visible, Enter/Space work;
  arrow keys in the segmented buttons; Escape closes dialogs.
- Lighthouse (DevTools → Lighthouse → Accessibility) on 3 random pages: score ≥ 90.

## 7. Offline and updates

- Visit a few pages, then DevTools → Network → Offline, reload: pages should still load.
- After a deploy, a normal reload should show the new version (no stale page).

## 8. Edge pages

- `/does-not-exist/` shows the 404 page. `/report/` with no saved results explains what to do.
- Student link (`?teach=1` on any tool): inputs locked, answer boxes, Reveal works.

## 9. Browsers

- Chrome/Edge (desktop), Firefox, Safari (Mac or iPhone), Android Chrome. With Chrome/Edge
  forced dark mode or a dark-mode extension enabled, the light theme must still look light.
