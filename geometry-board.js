'use strict';

(() => {
  const updateTheme = () => {
    const root = document.documentElement;
    try {
      root.dataset.theme = window.parent.document.documentElement.dataset.theme ||
        localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    } catch { /* The parent may use a different origin. */ }
  };
  updateTheme();
  window.addEventListener('storage', updateTheme);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', updateTheme);
  try {
    if (window.parent !== window) new MutationObserver(updateTheme).observe(window.parent.document.documentElement,
      {attributes: true, attributeFilter: ['data-theme']});
  } catch { /* Cross-origin embeds use the local preference. */ }

  const toolbarGroups = [
    [
      [0, 'Move', 'Drag a free point to explore your construction.'],
      [1, 'Point', 'Click the board to place a point, or click a curve to attach a point to it.'],
      [2, 'Line', 'Choose two points to draw the line through them.'],
      [15, 'Segment', 'Choose the two endpoints.'],
      [16, 'Polygon', 'Choose the vertices in order, then choose the first vertex again to close the polygon.']
    ],
    [
      [5, 'Intersect', 'Choose two lines or circles to mark their intersections.'],
      [19, 'Midpoint', 'Choose two points or one segment.'],
      [4, 'Perpendicular line', 'Choose a point and a line or segment.'],
      [3, 'Parallel line', 'Choose a point and a line or segment.'],
      [8, 'Perpendicular bisector', 'Choose a segment or two endpoints.'],
      [9, 'Angle bisector', 'Choose three points, with the angle vertex second.']
    ],
    [
      [10, 'Circle with center', 'Choose the center, then a point on the circle.'],
      [11, 'Circle through 3 points', 'Choose three noncollinear points on the circle.'],
      [13, 'Tangents', 'Choose a point and a circle. An exterior point gives two tangent lines.']
    ],
    [
      [36, 'Angle', 'Choose three points counterclockwise, with the vertex second.'],
      [38, 'Distance or length', 'Choose two points or one segment to measure its length.']
    ],
    [[6, 'Delete', 'Choose an object to delete it. Undo restores it and its dependent objects.']]
  ];
  const status = document.querySelector('#status');
  const area = document.querySelector('#canvas-area');
  const hint = document.querySelector('#hint');
  const chooser = document.querySelector('#drawing-tool');
  const hints = new Map();
  toolbarGroups.flat().forEach(([id, name, tip]) => {
    chooser.add(new Option(name, id));
    hints.set(id, tip);
  });
  const toolbar = toolbarGroups.map(modes => modes.map(([id]) => id).join(' ')).join(' | ');
  function unavailable() {
    status.innerHTML = '<h1>GeoGebra couldn’t load</h1><p>Check your internet connection, then try again. The other math labs work offline.</p><button class="btn" type="button">Retry</button>';
    status.querySelector('button').onclick = () => location.reload();
  }
  const timeout = setTimeout(unavailable, 45000);
  const script = document.createElement('script');
  script.src = 'https://www.geogebra.org/apps/deployggb.js';
  script.onerror = () => { clearTimeout(timeout); unavailable(); };
  script.onload = () => {
    if (typeof GGBApplet !== 'function') {
      clearTimeout(timeout);
      unavailable();
      return;
    }
    const applet = new GGBApplet({
      appName: 'classic', language: 'en', width: area.clientWidth, height: area.clientHeight,
      perspective: 'G', showMenuBar: false, showAlgebraInput: false, showToolBar: true, customToolBar: toolbar,
      showResetIcon: false, showZoomButtons: true, showFullscreenButton: false,
      enableRightClick: false, enableUndoRedo: true, enableShiftDragZoom: true,
      appletOnLoad(api) {
        clearTimeout(timeout);
        status.hidden = true;
        api.setAxesVisible(false, false);
        api.setGridVisible(false);
        hint.parentElement.hidden = false;
        function updateHint() {
          const mode = api.getMode();
          chooser.value = mode;
          hint.textContent = hints.get(mode) || '';
        }
        chooser.addEventListener('change', () => api.setMode(Number(chooser.value)));
        api.registerClientListener(event => {
          if (event.type === 'setMode') updateHint();
        });
        updateHint();
        new ResizeObserver(() => {
          if (area.clientWidth && area.clientHeight) api.setSize(area.clientWidth, area.clientHeight);
        }).observe(area);
      }
    }, true);
    applet.inject('applet');
  };
  document.head.append(script);
})();
