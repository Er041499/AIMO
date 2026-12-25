'use strict';

(() => {
  const {$, materialLink} = Notebook;
  const nav = $('lab-nav');
  if (!nav) return;
  const select = $('lab-select');
  const panel = $('lab-content');
  const board = $('geometry-lab');
  const expand = $('expand-board');

  function dataTable(headers, rows) {
    return `<table><thead><tr>${headers.map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(([label, ...values]) => `<tr><th scope="row">${label}</th>${values.map(value => `<td>${value}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  // All coordinates belong to the same 540 × 400 drawing surface.
  const text = (x, y, value, style = '') =>
    `<text x="${x}" y="${y}" class="${style}">${value}</text>`;
  const node = (x, y, value, style = '') =>
    `<g class="lab-node ${style}"><circle cx="${x}" cy="${y}" r="24"/>${text(x, y + 1, value, value >= 100 ? 'small' : '')}</g>`;
  const path = (points, style = '') => `<path class="${style}" d="M${points.join(' L')}"/>`;

  function pathCount(right, up) {
    let count = 1;
    for (let i = 1; i <= up; i++) count = count * (right + i) / i;
    return count;
  }

  function powerResidues(modulus, exponent) {
    return Array.from({length: modulus}, (_, n) => {
      // Reduce at each step so even 99^100 never exceeds integer precision.
      let r = 1;
      for (let i = 0; i < exponent; i++) r = r * n % modulus;
      return r;
    });
  }

  const labs = [
    {id: 'roots', title: 'Polynomial roots'},
    {
      id: 'paths', title: 'Grid paths', material: 'Grid paths', table: true,
      description: 'Start at the bottom left. Each point counts the shortest routes to it using only right and up moves.',
      goal: 'Create a grid with exactly 20 shortest paths.',
      wins: ([w, h]) => pathCount(w, h) === 20,
      prompt: 'Why is each interior number the sum of the numbers below and to its left?',
      controls: [{label: 'Right moves', min: 1, max: 7, value: 4}, {label: 'Up moves', min: 1, max: 5, value: 3}],
      draw([w, h]) {
        const step = Math.min(98, 474 / w, 326 / h);
        const x = i => 270 + (i - w / 2) * step;
        const y = j => 200 - (j - h / 2) * step;
        const count = Array.from({length: w + 1}, (_, i) => Array.from({length: h + 1}, (_, j) => pathCount(i, j)));
        let diagram = '';
        for (let i = 0; i <= w; i++) diagram += path([[x(i), y(0)], [x(i), y(h)]]);
        for (let j = 0; j <= h; j++) diagram += path([[x(0), y(j)], [x(w), y(j)]]);
        diagram += path([[x(0), y(0)], [x(w), y(0)], [x(w), y(h)]], 'arc');
        count.forEach((column, i) => column.forEach((value, j) => {
          diagram += node(x(i), y(j), value, i === w && j === h ? 'solid' : i + j === 0 ? 'tinted' : '');
        }));
        const table = dataTable(['↑ / →', ...count.map((_, i) => i)],
          Array.from({length: h + 1}, (_, j) => [j, ...count.map(column => column[j])]));
        return {diagram, table, result: `${w + h} moves &nbsp; · &nbsp; C(${w + h}, ${w}) = ${count[w][h]} shortest paths`};
      }
    },
    {
      id: 'residues', title: 'Square residues', material: 'Congruences and modular operations', table: true,
      description: 'Raise each top number n to the power k, then divide by m. The lower number is the remainder. Set k to 2 for squares.',
      goal: 'Find an exponent and modulus that give exactly four distinct remainders.',
      wins: ([m,k]) => new Set(powerResidues(m,k)).size === 4,
      prompt: 'Try modulus 8. Compare squares and cubes. Which remainders occur for both powers?',
      controls: [{label: 'Modulus m', min: 2, max: 100, value: 8},
        {label: 'Exponent k', min: 1, max: 100, value: 2}],
      draw([m,k]) {
        const residues = powerResidues(m,k);
        const columns = m > 6 ? Math.min(6,Math.ceil(m / 2)) : m;
        const height = Math.max(400, Math.ceil(m / columns)*190 + 20);
        const diagram = residues.map((value, i) => {
          const row = Math.floor(i / columns);
          const size = Math.min(columns, m - row * columns);
          const x = 270 + (i % columns - (size - 1) / 2) * 84;
          const y = m <= 6 ? 150 : 55 + row * 190;
          return path([[x, y], [x, y + 66]]) + path([[x - 7, y + 59], [x, y + 66], [x + 7, y + 59]]) +
            node(x, y, i) + node(x, y + 100, value, 'tinted');
        }).join('');
        const expression = `n<sup>${k}</sup> mod ${m}`;
        const distinct = [...new Set(residues)].sort((a,b)=>a-b);
        const table = dataTable(['n', expression], residues.map((value, n) => [n, value]));
        return {diagram, height, table, result: `${expression} · ${distinct.length} distinct remainders<br>${distinct.join(', ')}`};
      }
    },
    {id: 'induction', title: 'Triangular sums', investigate: true},
    {id: 'handshakes', title: 'Handshakes', investigate: true}
  ];

  function exploration(lab) {
    const material = Catalog.related(lab.material);
    const powers = lab.id === 'residues';
    panel.innerHTML = `
      <div class="lab-layout">
        <figure>
          ${powers ? '<div class="power-chart" role="region" aria-label="Power residues diagram">' : ''}
          <svg class="lab-figure" aria-hidden="true" viewBox="0 0 540 400"></svg>
          ${powers ? '</div>' : ''}
          <figcaption id="lab-result" aria-live="polite"></figcaption>
        </figure>
        <div class="lab-settings">
          <h2 id="lab-title">${lab.name || lab.title}</h2>
          <p>${lab.description}</p>
          <div class="lab-controls">
            ${lab.controls.map(({label, min, max, value}, i) => `
              ${powers ? `<div class="power-field"><label for="range-${i}">${label}</label>
                <input type="number" id="value-${i}" aria-label="${label} value" aria-describedby="power-error" required min="${min}" max="${max}" value="${value}" step="1" inputmode="numeric"></div>`
              : `<label for="range-${i}">${label} <span id="value-${i}" aria-hidden="true"></span></label>`}
              <input type="range" id="range-${i}" min="${min}" max="${max}" value="${value}">`).join('')}
            ${powers?'<p id="power-error" role="status" hidden></p>':''}
            <button id="reset-lab" type="button">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/></svg>
              Reset values
            </button>
          </div>
          <div class="lab-challenge">
            <h3>Challenge</h3><p>${lab.goal}</p>
            <button class="btn" id="check-lab" type="button">Check challenge</button>
            <p id="challenge-feedback" role="status"></p>
          </div>
        </div>
      </div>
      ${lab.table ? '<details class="lab-data"><summary>View diagram values</summary><div id="lab-table"></div></details>' : ''}
      <div class="lab-prompt">
        <h3>Explore further</h3>
        <p>${lab.prompt}</p>
        <a href="${materialLink(material)}">${material.t} · ${Notebook.escape(material.n)}
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
        </a>
      </div>`;
    const diagram = panel.querySelector('.lab-figure');
    const inputs = [...panel.querySelectorAll('input[type=range]')];
    const fields = [...panel.querySelectorAll('.power-field input')];
    const feedback = $('challenge-feedback');
    const currentValues = () => inputs.map(input => Number(input.value));
    function validatePowers(){
      const notice=$('power-error');
      const messages=[];
      fields.forEach((field,i)=>{
        const invalid=!field.validity.valid||!Number.isInteger(field.valueAsNumber);
        field.setAttribute('aria-invalid', String(invalid));
        if(invalid)messages.push(`${lab.controls[i].label} must be a whole number from ${field.min} to ${field.max}.`);
      });
      notice.hidden=!messages.length;
      notice.textContent=messages.length?messages.join(' ')+' The diagram uses the last valid values.':'';
      $('check-lab').disabled=Boolean(messages.length);
      feedback.textContent='';
    }
    function paint() {
      feedback.textContent = '';
      inputs.forEach((input, i) => {
        const label = input.value + (lab.controls[i].unit || '');
        input.setAttribute('aria-valuetext', label);
        input.style.setProperty('--amount', (input.value - input.min) / (input.max - input.min) * 100 + '%');
        if (!powers) $('value-' + i).textContent = label;
      });
      const {result, diagram: drawing, table, height} = lab.draw(currentValues());
      if (powers) {
        diagram.setAttribute('viewBox', '0 0 540 ' + height);
        diagram.parentElement.classList.toggle('long', height > 400);
        diagram.parentElement.tabIndex = height > 400 ? 0 : -1;
        $('lab-title').textContent = inputs[1].value === '2' ? lab.title : 'Power residues';
      }
      diagram.innerHTML = drawing;
      $('lab-result').innerHTML = result;
      if (lab.table) $('lab-table').innerHTML = table;
    }
    inputs.forEach((slider,i)=>slider.addEventListener('input',()=>{
      if(powers){
        fields[i].value=slider.value;
        validatePowers();
      }
      paint();
    }));
    fields.forEach((field,i)=>{
      const slider=inputs[i];
      field.oninput=()=>{
        validatePowers();
        if(field.getAttribute('aria-invalid')==='true')return;
        slider.value=field.value;
        paint();
      };
      field.onblur=()=>{if(field.validity.valid)field.value=slider.value};
      field.onkeydown = event => { if (event.key === 'Enter') field.blur(); };
    });
    $('check-lab').addEventListener('click', () => {
      const won = lab.wins(currentValues());
      feedback.classList.toggle('solved', won);
      feedback.textContent = won ? 'Challenge solved. Can you explain why it works?' : 'That doesn’t match the goal yet. Change a value and try again.';
      if (won) Notebook.animateFeedback(feedback, 'enter');
    });
    $('reset-lab').addEventListener('click', () => {
      inputs.forEach(input => { input.value = input.defaultValue; });
      fields.forEach(field=>{field.value=field.defaultValue});
      if(powers)validatePowers();
      paint();
    });
    paint();
  }

  nav.innerHTML = labs.map(lab => `<a href="#${lab.id}">${lab.title}</a>`).join('');
  labs.forEach(lab => select.add(new Option(lab.title, lab.id)));
  select.add(new Option('GeoGebra board', 'geometry'));
  select.addEventListener('change', () => { location.hash = select.value; });

  if (document.fullscreenEnabled && board.requestFullscreen) {
    expand.hidden = false;
    expand.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await board.requestFullscreen();
      } catch {
        expand.hidden = true;
      }
    });
    document.addEventListener('fullscreenchange', () => {
      expand.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
    });
  }

  // Keep the live controls and graph history for each lab while this page is open.
  // Only one lab is attached at a time, since they share label and control IDs.
  const workspaces = new Map();
  let activeLab;
  function render() {
    if (location.hash === '#main' && activeLab) return;
    if (location.hash === '#angles') history.replaceState(null, '', '#roots');
    if (['#polygon', '#area', '#geogebra'].includes(location.hash)) history.replaceState(null, '', '#geometry');
    const lab = labs.find(entry => '#' + entry.id === location.hash) || labs[0];
    const showBoard = location.hash === '#geometry';
    select.value = showBoard ? 'geometry' : lab.id;
    if (activeLab === select.value) return;
    const previous = activeLab;
    if (previous && previous !== 'geometry' && previous !== 'roots') {
      workspaces.set(previous, [...panel.childNodes]);
    }
    panel.replaceChildren();
    activeLab = select.value;
    [...nav.children].forEach(link => {
      if (link.hash === '#' + select.value) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    board.hidden = !showBoard;
    panel.hidden = showBoard;
    $('open-board').hidden = showBoard;
    if (showBoard) {
      const frame = board.querySelector('iframe');
      if (!frame.hasAttribute('src')) frame.src = 'geometry-board.html';
      $('geometry-title').focus({preventScroll: true});
    } else {
      if (workspaces.has(lab.id)) {
        panel.replaceChildren(...workspaces.get(lab.id));
        workspaces.delete(lab.id);
      } else if (lab.id === 'roots') RootFinder.open(panel);
      else if (lab.investigate) Investigations.open(panel, lab);
      else exploration(lab);
      if (previous) Notebook.animateFeedback(panel, 'enter');
    }
  }

  render();
  addEventListener('hashchange', render);
})();
