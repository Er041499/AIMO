'use strict';

(() => {
  const {$, read, write, escape, materialLink, icon, animateFeedback} = Notebook;
  const modes = {
    order: 'Build the proof',
    flaw: 'Spot the flaw',
    move: 'Find the next move'
  };
  const puzzles = [
    {
      id: 'three-neighbors', title: 'Three neighbors', mode: 'order',
      lesson: 'Six divides n³ − n',
      prompt: 'Prove that n³ − n is divisible by 6 for every integer n.',
      options: [
        'So both 2 and 3 divide n³ − n. Because they are coprime, 6 divides it.',
        'Factor n³ − n as (n − 1)n(n + 1).',
        'Among those three consecutive integers, at least one is even and exactly one is a multiple of 3.',
        'The factors n − 1, n, and n + 1 are three consecutive integers.'
      ],
      answer: [1, 3, 2, 0],
      hint: 'Which card rewrites the expression so you can see the three consecutive integers?',
      explain: 'Factoring makes the consecutive integers visible. Their product picks up a factor of 2 and a factor of 3, and coprimality lets you combine them.'
    },
    {
      id: 'missing-branch', title: 'The missing branch', mode: 'flaw',
      lesson: 'Core algebraic identities',
      prompt: 'A student claims that x = 3 is the only real solution of x² = 9. At which line does their proof first go wrong?',
      options: [
        'Subtract 9 from both sides to get x² − 9 = 0.',
        'Factor to get (x − 3)(x + 3) = 0.',
        'Divide both sides by x + 3 to get x − 3 = 0.',
        'Therefore x = 3.'
      ],
      answer: [2],
      hint: 'A division is only valid when its denominator is nonzero. Which value makes the denominator zero?',
      explain: 'Dividing by x + 3 silently excludes x = −3. The zero-product rule gives x − 3 = 0 or x + 3 = 0, so both 3 and −3 solve the equation.'
    },
    {
      id: 'square-detective', title: 'Square detective', mode: 'move',
      lesson: 'No integer solutions mod 4',
      prompt: 'You want to prove that a² + b² = 4c + 3 has no integer solutions. Which observation gives an immediate contradiction?',
      options: [
        'The right side is odd, so a and b must both be even.',
        'Every square is 0 or 1 mod 4, so two squares can sum only to 0, 1, or 2 mod 4.',
        'Because the right side is positive, both a and b must be positive.',
        'Every odd number is 0 or 1 mod 4.'
      ],
      answer: [1],
      hint: 'Square a few even and odd integers and classify their remainders when divided by 4.',
      explain: 'Even squares are 0 mod 4 and odd squares are 1 mod 4. Adding two such remainders never gives 3, which is the remainder of 4c + 3.'
    },
    {
      id: 'draw-a-fan', title: 'Draw a fan', mode: 'order',
      lesson: 'Angle sum of a polygon',
      prompt: 'Build the proof that the interior angles of a convex n-gon add up to (n − 2) × 180°.',
      options: [
        'These diagonals split the polygon into n − 2 triangles.',
        'The triangle angles together are exactly the polygon’s interior angles, so their total is (n − 2) × 180°.',
        'Fix a vertex of the convex polygon.',
        'Draw a diagonal from that vertex to each nonadjacent vertex.'
      ],
      answer: [2, 3, 0, 1],
      hint: 'Start by selecting the point all the diagonals will have in common.',
      explain: 'Every pair of neighboring vertices along the opposite boundary makes one triangle with the fixed vertex. Since that boundary visits n − 1 vertices, it gives n − 2 triangles.'
    },
    {
      id: 'a-double-count', title: 'Counted twice', mode: 'flaw',
      lesson: 'Graphs and the handshaking lemma',
      prompt: 'A student studies a group in which each of 6 people shook exactly 3 hands. Where does the count first go wrong?',
      options: [
        'Model each person as a vertex and each handshake as an edge.',
        'Each of the 6 vertices has degree 3.',
        'The sum of the degrees is 18.',
        'Each handshake contributes one to that sum, so there were 18 handshakes.'
      ],
      answer: [3],
      hint: 'If two people shake hands, how many people record that handshake in their own counts?',
      explain: 'Each edge contributes one to the degree of each of its two endpoints. The degree sum is twice the number of handshakes, so there were 9 handshakes.'
    },
    {
      id: 'shortest-route', title: 'The shortest route', mode: 'move',
      lesson: 'Grid paths',
      prompt: 'A route needs exactly 4 right moves and 3 up moves. Which choice uniquely describes one route?',
      options: [
        'Choose how many of the 7 moves are to the right.',
        'Choose the 3 positions occupied by up moves among the 7 moves.',
        'Choose the starting and ending positions.',
        'Choose the first move and the last move.'
      ],
      answer: [1],
      hint: 'For a route like R U R R U R U, what can you record so you can reconstruct every letter?',
      explain: 'Once you know the three up positions, every other position must be right. This gives C(7, 3) = 35 routes.'
    },
    {
      id: 'build-the-contradiction', title: 'Build a contradiction', mode: 'order',
      lesson: '√2 is irrational',
      prompt: 'Arrange the steps of a proof that √2 is irrational.',
      options: [
        'Substitute a = 2k to get b² = 2k². Thus b is even too, contradicting that the fraction is reduced.',
        'Assume √2 = a/b for positive integers a and b with no common factor.',
        'Because a² is even, a is even. Write a = 2k.',
        'Square the equation and multiply by b² to get a² = 2b².'
      ],
      answer: [1, 3, 2, 0],
      hint: 'A proof by contradiction begins by assuming the opposite of the claim.',
      explain: 'The equation forces both numerator and denominator to be even. That contradicts the choice of a reduced fraction.'
    },
    {
      id: 'broken-domino', title: 'The missing domino', mode: 'flaw',
      lesson: 'Mathematical induction',
      prompt: 'Someone argues that 2ⁿ is greater than 100 for all integers n ≥ 1. What is missing from this induction proof?',
      options: [
        'A base case. At n = 1 the claim is false.',
        'An induction hypothesis. The argument never assumes the claim for k.',
        'An algebra correction. From 2ᵏ > 100 we cannot deduce 2 × 2ᵏ > 200.',
        'A step from k to k + 2 instead of from k to k + 1.'
      ],
      context: 'Their argument: If 2ᵏ > 100, then 2ᵏ⁺¹ = 2 × 2ᵏ > 200 > 100. Therefore the claim holds for every n ≥ 1.',
      answer: [0],
      hint: 'The step says what happens if the claim is already true. Where does the chain start?',
      explain: 'The induction step is correct, but the claim fails at the proposed starting value. Starting at n = 7 works because 2⁷ = 128.'
    },
    {
      id: 'equal-footing', title: 'On equal footing', mode: 'move',
      lesson: 'Bounding products with a fixed sum',
      prompt: 'Positive numbers x and y satisfy x + y = 12. Which identity immediately gives an upper bound of 36 for xy?',
      options: [
        'xy = 36 − (x − y)²/4',
        'xy = 12 − (x − y)²',
        'xy = 36 + (x − y)²/4',
        'xy = (x + y)²'
      ],
      answer: [0],
      hint: 'Expand (x + y)² − (x − y)², then divide by 4.',
      explain: 'The difference of the two squares is 4xy. Substituting x + y = 12 gives xy = 36 − (x − y)²/4, and equality holds exactly when x = y = 6.'
    }
  ];

  const key = 'olympiad-puzzles-v1';
  const board = $('puzzle-board');
  const picker = $('puzzle-picker');
  
  let puzzle;
  let order = [];
  let checked = false;
  const attempts = new Map();
  // A cold start can display the first puzzle before saved completions arrive.
  // Only auto-select the next puzzle if the student hasn't chosen or started one.
  let autoSelect = !location.hash;
  function keepSelection() { autoSelect = false; }
  board.addEventListener('click', keepSelection, true);
  board.addEventListener('input', keepSelection);
  picker.addEventListener('click', keepSelection);

  function solved() {
    const stored = read(key);
    return new Set(Array.isArray(stored) ? stored.filter(id => puzzles.some(entry => entry.id === id)) : []);
  }

  function updatePicker() {
    const complete = solved();
    const loading = AimoCloud.loading && !complete.size;
    $('puzzle-count').textContent = loading ? 'Loading progress…' : `${complete.size} of ${puzzles.length} puzzles solved`;
    $('puzzle-meter').max = puzzles.length;
    if (loading) $('puzzle-meter').removeAttribute('value');
    else $('puzzle-meter').value = complete.size;
    picker.innerHTML = puzzles.map((entry, i) => `
      <a href="#${entry.id}"${entry === puzzle ? ' aria-current="location"' : ''}>
        <span class="puzzle-index">${complete.has(entry.id)
          ? `<span role="img" aria-label="Solved">${icon('check')}</span>`
          : i + 1}</span>
        <span>${escape(entry.title)}<small>${modes[entry.mode]}</small></span>
      </a>`).join('');
    $('puzzle-select').innerHTML = puzzles.map((entry, i) =>
      `<option value="${entry.id}"${entry === puzzle ? ' selected' : ''}>${i+1}. ${escape(entry.title)}${complete.has(entry.id) ? ' (solved)' : ''}</option>`
    ).join('');
  }

  $('puzzle-select').addEventListener('change', event => {
    location.hash = event.target.value;
  });

  function render({focus = false, resume = false} = {}) {
    if (puzzle && !checked) {
      attempts.set(puzzle.id, {
        order, choice: board.querySelector('input:checked')?.value,
        hint: !$('puzzle-hint').hidden
      });
    }
    const complete = solved();
    const selected = resume ? null : puzzles.find(entry => '#' + entry.id === location.hash);
    puzzle = selected || puzzles.find(entry => !complete.has(entry.id)) || puzzles[0];
    if (complete.size) autoSelect = false;
    if (location.hash !== '#' + puzzle.id) history.replaceState(null, '', '#' + puzzle.id);
    const lesson = Catalog.related(puzzle.lesson);
    const build = puzzle.mode === 'order';
    const attempt = attempts.get(puzzle.id);
    order = attempt?.order || [];
    checked = false;
    updatePicker();

    board.dataset.mode = puzzle.mode;
    $('puzzle-title').textContent = puzzle.title;
    $('puzzle-body').innerHTML = `
      <p class="puzzle-meta"><strong>${modes[puzzle.mode]}</strong> · ${escape(lesson.t)}</p>
      <p class="puzzle-statement">${escape(puzzle.prompt)}</p>
      ${puzzle.context ? `<blockquote>${escape(puzzle.context)}</blockquote>` : ''}
      ${build ? `
        <div class="proof-workspace">
          <p class="puzzle-instruction">Select each step in order. Select it again to remove it.</p>
          <ol id="proof-order" aria-label="Your proof"></ol>
          <ul id="proof-deck" aria-label="Available steps"></ul>
          <div class="puzzle-tools">
            <span id="proof-count" role="status"></span>
            <button type="button" id="puzzle-clear" disabled>${icon('rotateCcw')} Clear steps</button>
          </div>
        </div>` : `
        <fieldset class="puzzle-options">
          <legend>${puzzle.mode === 'flaw' ? (puzzle.context ? 'Select the missing part' : 'Select the first incorrect line') : 'Select the best move'}</legend>
          ${puzzle.options.map((option, i) => `
            <label><input name="puzzle-choice" type="radio" value="${i}"><span>${escape(option)}</span></label>`).join('')}
        </fieldset>`}
      <div class="puzzle-actions">
        <button type="button" class="btn" id="puzzle-check">Check answer ${icon('arrowRight')}</button>
        <button type="button" id="puzzle-hint-toggle" aria-controls="puzzle-hint" aria-expanded="false">${icon('lightbulb')} Show hint</button>
      </div>
      <p id="puzzle-hint" hidden>${escape(puzzle.hint)}</p>
      <p id="puzzle-feedback" role="status"></p>
      <div id="puzzle-solution" hidden></div>`;
    if (build) renderOrder();
    else if (attempt?.choice !== undefined) {
      board.querySelector(`input[value="${attempt.choice}"]`).checked = true;
    }
    if (attempt?.hint) showHint(true);
    if (focus && document.activeElement !== $('puzzle-select')) {
      $('puzzle-title').focus({preventScroll: true});
      if (board.getBoundingClientRect().top < 66) board.scrollIntoView({block: 'start'});
      animateFeedback(board, 'enter');
    }
  }

  function renderOrder() {
    const card = (i, position) => {
      const placed = position !== undefined;
      // Keep short sums and products together at narrow reading widths.
      const text = escape(puzzle.options[i]).replace(/ ([+−]) /g, '\u00a0$1\u00a0');
      return `<li><button type="button" data-step="${i}">
        <span class="proof-step-label">${placed ? position + 1 : String.fromCharCode(65 + i)}</span>
        <span>${text}</span>${icon(placed ? 'x' : 'plus')}
        <span class="visually-hidden">${placed ? 'Remove step' : 'Add step'}</span>
      </button></li>`;
    };
    $('proof-deck').innerHTML = puzzle.options.map((_, i) => order.includes(i) ? '' : card(i)).join('');
    $('proof-order').innerHTML = order.map(card).join('');
    $('proof-count').textContent = `${order.length} of ${puzzle.options.length} steps placed`;
    $('puzzle-clear').disabled = !order.length;
  }

  function clearFeedback() {
    $('puzzle-feedback').textContent = '';
    board.querySelector('.puzzle-tried')?.classList.remove('puzzle-tried');
  }

  board.addEventListener('change', event => {
    if (event.target.name === 'puzzle-choice') clearFeedback();
  });

  board.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.id === 'puzzle-replay') {
      render({focus: true});
      return;
    }
    if (checked) return;
    if (button.dataset.step !== undefined) {
      const i = Number(button.dataset.step);
      const placed = order.includes(i);
      order = placed ? order.filter(value => value !== i) : [...order, i];
      renderOrder();
      clearFeedback();
      const moved = board.querySelector(`[data-step="${i}"]`);
      if (!placed) animateFeedback(moved, 'enter');
      const next = placed ? moved : $('proof-deck').querySelector('button') || $('puzzle-check');
      next.focus({preventScroll: event.detail > 0});
    } else if (button.id === 'puzzle-clear') {
      order = [];
      renderOrder();
      clearFeedback();
      $('proof-deck').querySelector('button').focus();
    } else if (button.id === 'puzzle-hint-toggle') {
      const hint = $('puzzle-hint');
      showHint(hint.hidden);
      if (!hint.hidden) {
        animateFeedback(hint, 'enter');
        hint.scrollIntoView({block:'nearest'});
      }
    } else if (button.id === 'puzzle-check') {
      checkAnswer();
    }
  });

  function showHint(open) {
    const button = $('puzzle-hint-toggle');
    $('puzzle-hint').hidden = !open;
    button.setAttribute('aria-expanded', open);
    button.lastChild.textContent = open ? ' Hide hint' : ' Show hint';
  }

  function retry(message, target) {
    if (target) target.classList.add('puzzle-tried');
    const feedback = $('puzzle-feedback');
    feedback.textContent = message;
    // Keep the next keyboard action on the step or option that needs attention.
    const next = board.querySelector('input:checked') ||
      board.querySelector('input, .puzzle-tried[data-step], #proof-deck button');
    next?.focus({preventScroll: true});
    feedback.scrollIntoView({block: 'nearest'});
    if (next?.matches(':focus-visible')) next.scrollIntoView({block: 'nearest'});
  }

  function checkAnswer() {
    const build = puzzle.mode === 'order';
    const chosen = board.querySelector('input:checked');
    if (!build && !chosen) return retry('Select one of the answers above.');
    if (build && order.length !== puzzle.options.length) {
      return retry(`Select all ${puzzle.options.length} steps before checking your proof.`);
    }
    const selection = build ? order : [Number(chosen.value)];
    const mistake = puzzle.answer.findIndex((value, i) => value !== selection[i]);
    if (mistake !== -1) {
      const message = build
        ? `Reconsider step ${mistake + 1}. Select it to remove it, then rebuild from there.`
        : 'Try another choice.';
      const target = build ? $('proof-order').children[mistake].firstElementChild : chosen.closest('label');
      showHint(true);
      return retry(message, target);
    }

    checked = true;
    attempts.delete(puzzle.id);
    const complete = solved();
    complete.add(puzzle.id);
    write(key, [...complete]);
    updatePicker();
    clearFeedback();
    const index = puzzles.indexOf(puzzle);
    const next = [...puzzles.slice(index + 1), ...puzzles.slice(0, index)].find(entry => !complete.has(entry.id));
    const lesson = Catalog.related(puzzle.lesson);
    const solution = $('puzzle-solution');
    solution.innerHTML = `<h3 tabindex="-1">${icon('check')} ${next ? 'Correct' : 'All puzzles solved'}</h3>
      <p>${escape(puzzle.explain)}</p>
      <div class="puzzle-actions">
        ${next ? `<a class="btn" href="#${next.id}">Next puzzle ${icon('arrowRight')}</a>` : `<a class="btn" href="practice.html">Try a full proof ${icon('arrowRight')}</a>`}
        <button type="button" id="puzzle-replay">Replay puzzle</button>
        <a href="${materialLink(lesson)}">Related lesson</a>
      </div>`;
    solution.hidden = false;
    board.querySelector('.puzzle-actions').hidden = $('puzzle-hint').hidden = true;
    board.querySelectorAll('input, [data-step]').forEach(control => {
      control.disabled = true;
      control.removeAttribute('aria-label');
    });
    if (build) {
      board.querySelector('.puzzle-tools').hidden = true;
      board.querySelector('.puzzle-instruction').hidden = true;
    }
    solution.querySelector('h3').focus({preventScroll:true});
    solution.scrollIntoView({block:'nearest'});
    animateFeedback(solution, 'enter');
  }

  addEventListener('hashchange', () => {
    keepSelection();
    if (location.hash !== '#main' && location.hash !== '#' + puzzle.id) render({focus: true});
  });
  addEventListener('storage', event => {
    if (event.key && event.key !== key) return;
    if (autoSelect && solved().has(puzzle.id)) render({resume:true});
    else updatePicker();
  });
  render();
})();
