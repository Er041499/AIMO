'use strict';

(() => {
  const { $, read, write, keys, itemKey, status, update, escape, materialLink,
    problems, animateFeedback, icon, exercise, bindDraft } = Notebook;
  const byKey = new Map(problems.map(item => [itemKey(item), item]));
  const results = ['Solved', 'Saved for review'];
  const panel = $('round');
  const form = $('setup');
  const start = form.querySelector('[type="submit"]');
  let round;
  let first;

  function restore(value) {
    if (!Array.isArray(value?.entries) || !value.entries.length ||
        !Number.isInteger(value.index) || value.index < 0 || value.index > value.entries.length ||
        !value.entries.every((entry, i) => byKey.has(entry?.key) && (i >= value.index || results.includes(entry.result)))) {
      return null;
    }
    return {...value, entries: value.entries.map(entry => ({
      ...entry, draft: typeof entry.draft === 'string' ? entry.draft : ''
    }))};
  }

  TOPICS.forEach(topic => $('topic').add(new Option(topic.name, topic.name)));
  const mode = new URLSearchParams(location.search).get('pool');
  if (['all', 'saved', 'new'].includes(mode)) $('pool').value = mode;
  start.innerHTML = 'Start round' + icon('arrowRight');
  $('shuffle').innerHTML = icon('shuffle') + 'Shuffle';

  function matchingProblems() {
    const topic = $('topic').value;
    const level = form.elements.level.value;
    const pool = $('pool').value;
    return problems.filter(item =>
      (!topic || item.t === topic) &&
      (!level || item.l === level) &&
      (pool !== 'saved' || status(item).saved) &&
      (pool !== 'new' || !status(item).done));
  }

  function pick(items) {
    return items.splice(Math.floor(Math.random() * items.length), 1)[0];
  }

  function preview(shuffle = false) {
    const matches = matchingProblems();
    const count = Math.min(3, matches.length);
    start.disabled = !count;
    $('shuffle').hidden = matches.length < 2;
    $('matching').textContent =
      !count ? 'No matching problems' :
      count === 1 ? '1 problem' :
      `${count} of ${matches.length} problems`;
    $('setup-error').hidden = !!count;
    if (!count) {
      first = null;
      $('preview-content').replaceChildren();
      $('setup-error').textContent = $('pool').value === 'saved'
        ? 'No saved problems match these choices. Try another level or save problems in the library.'
        : 'Try a different topic, difficulty or problem set.';
      return;
    }
    // Keep the first problem when it still matches, unless the student asks for another.
    if (!matches.includes(first)) first = pick(matches);
    else if (shuffle && matches.length > 1) first = pick(matches.filter(item => item !== first));
    const content = $('preview-content');
    content.innerHTML = `<h2>${Notebook.inline(first.n)}</h2><p class="statement">${Notebook.typeset(first.q)}</p>
      <p class="problem-topic">${escape(first.t)}<span>${escape(first.l)}</span></p>`;
    if (shuffle) animateFeedback(content, 'enter');
  }

  form.addEventListener('change', () => preview());
  $('shuffle').addEventListener('click', () => preview(true));
  window.addEventListener('storage', event => {
    if (!form.hidden && (!event.key || event.key === keys.progress)) preview();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const matching = matchingProblems();
    if (!matching.includes(first)) {
      preview();
      return;
    }
    matching.splice(matching.indexOf(first), 1);
    const chosen = [first];
    while (chosen.length < 3 && matching.length) chosen.push(pick(matching));
    const entries = chosen.map(item => ({key: itemKey(item), draft: '', result: ''}));
    round = {entries, index: 0};
    write(keys.round, round);
    render(true);
  });

  function render(focus) {
    panel.hidden = false;
    form.hidden = true;
    $('studio-guide').hidden = true;
    const entry = round.entries[round.index];
    const meter = $('round-meter');
    meter.hidden = !entry;
    if (entry) {
      const item = byKey.get(entry.key);
      meter.innerHTML = `Problem ${round.index + 1} of ${round.entries.length}
        <progress value="${round.index + 1}" max="${round.entries.length}" aria-label="Current problem"></progress>`;
      panel.innerHTML = `${exercise(item, 'draft')}
        <div class="proof-actions">
          <button id="again" type="button">${icon('bookmark')} Revisit later</button>
          <button class="btn" id="solve" type="button">${icon('check')} Mark solved</button>
        </div>`;
      bindDraft('draft', entry.draft, draft => {
        entry.draft = draft;
        return write(keys.round, round);
      });
      function finish(solved) {
        update(item, solved ? {done: true} : {saved: true});
        entry.result = results[solved ? 0 : 1];
        round.index++;
        write(keys.round, round);
        render(true);
      }
      $('again').addEventListener('click', () => finish(false));
      $('solve').addEventListener('click', () => finish(true));
    } else {
      showReview();
    }
    if (focus) {
      panel.querySelector('h2').focus({preventScroll: true});
      $('main').scrollIntoView({block: 'start'});
      animateFeedback(panel, 'enter');
    }
  }

  function showReview() {
    const solved = round.entries.filter(entry => entry.result === 'Solved').length;
    panel.innerHTML = `<section class="round-summary">
      <h2 tabindex="-1">${icon('circleCheck')} Round complete</h2>
      <p>${solved} of ${round.entries.length} marked solved. Review your drafts before starting another round.</p>
      <ul class="round-review">${round.entries.map(entry => {
        const item = byKey.get(entry.key);
        return `<li><details><summary>
          <span>${Notebook.inline(item.n)}</span>
          <span class="review-result">${icon(entry.result === results[0] ? 'check' : 'bookmark')}${escape(entry.result)}</span>
          </summary>
          <p class="draft-review">${escape(entry.draft || 'No proof drafted.')}</p>
          <a href="${materialLink(item)}">Review in the library ${icon('arrowUpRight')}</a>
          </details></li>`;
      }).join('')}</ul>
      <button class="btn" type="button" id="restart">Choose another round ${icon('arrowRight')}</button>
    </section>`;
    $('restart').addEventListener('click', () => {
      round = null;
      first = null;
      write(keys.round, null);
      panel.hidden = true;
      form.hidden = false;
      $('studio-guide').hidden = false;
      preview();
      $('topic').focus();
    });
  }

  round = restore(read(keys.round));
  if (round) render(false);
  else preview();
})();
