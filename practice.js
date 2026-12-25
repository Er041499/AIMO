'use strict';

(() => {
  const { $, write, keys, itemKey, status, update, escape, materialLink,
    problems, practiceRound, roundResults: results, animateFeedback, icon, exercise, bindDraft } = Notebook;
  const byKey = new Map(problems.map(item => [itemKey(item), item]));
  const panel = $('round');
  const form = $('setup');
  const start = form.querySelector('[type="submit"]');
  const replace = $('replace-round');
  const replaceNote = $('replace-note').textContent;
  let round = practiceRound();
  let first;

  // An unresolved round is not an empty round. Let students explore the
  // choices, but don't silently discard an older draft while restoring it.
  const unknownRound = () => AimoCloud.loading || (AimoCloud.user && !AimoCloud.hasSnapshot(keys.round));
  let checking = !!unknownRound();
  if (checking) {
    const deadline = setTimeout(finishCheck,4500);
    function finishCheck() {
      checking = false;
      clearTimeout(deadline);
      document.removeEventListener('aimo:sync', checkRound);
      window.removeEventListener('offline', finishCheck);
      if (!form.hidden) preview();
    }
    function checkRound() {
      if (!unknownRound() || !navigator.onLine) finishCheck();
    }
    AimoCloud.ready.then(checkRound);
    document.addEventListener('aimo:sync', checkRound);
    window.addEventListener('offline', finishCheck);
  }

  TOPICS.forEach(topic => $('topic').add(new Option(topic.name, topic.name)));
  const url = new URL(location.href);
  const mode = url.searchParams.get('pool');
  const requestedSet = ['all', 'saved', 'new'].includes(mode);
  if (requestedSet) $('pool').value = mode;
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
    start.disabled = !count || checking;
    $('shuffle').hidden = matches.length < 2;
    $('matching').textContent =
      checking ? 'Checking for a saved round…' :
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

  function setup(focus = false) {
    panel.hidden = true;
    $('round-meter').hidden = true;
    $('studio-guide').hidden = false;
    $('round-return').hidden = !round;
    if (round) {
      const pending = round.index < round.entries.length;
      $('round-note').textContent = pending
        ? `Round paused at problem ${round.index + 1} of ${round.entries.length}.`
        : 'Your last round is ready to review.';
      $('resume-round').innerHTML = (pending ? 'Resume round' : 'Review round') + icon('arrowRight');
    }
    form.hidden = false;
    preview();
    if (focus) {
      $('main').scrollIntoView({block: 'start'});
      $('topic').focus({preventScroll: true});
      animateFeedback(form, 'enter');
    }
  }

  $('resume-round').addEventListener('click', () => render(true));
  form.addEventListener('change', () => preview());
  $('shuffle').addEventListener('click', () => preview(true));
  window.addEventListener('storage', event => {
    if (!form.hidden && (!event.key || event.key === keys.progress)) preview();
    if (!event.key || event.key === keys.round) {
      if (replace.open) replace.close('cancel');
      const latest = practiceRound();
      const resume=!requestedSet && !round && latest && latest.index<latest.entries.length;
      if(resume && panel.hidden && !form.contains(document.activeElement)){
        round=latest;
        render(false);
        return;
      }
      if (panel.hidden || !latest) {
        round = latest;
        setup();
      } else if (latest.index === round.index && latest.entries.length === round.entries.length &&
          latest.entries.every((entry, i) => entry.key === round.entries[i].key) && $('draft')) {
        // Keep the existing input and caret when another tab saves the same round.
        latest.entries.forEach((entry, i) => Object.assign(round.entries[i], entry));
        const draft = round.entries[round.index].draft;
        if ($('draft').value !== draft) {
          $('draft').value = draft;
          $('draft-status').textContent = 'Updated in another tab';
        }
      } else {
        round = latest;
        render(false);
      }
    }
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (start.disabled) return;
    if (unknownRound() || round?.entries.some(entry => entry.draft.trim()) || (round && round.index < round.entries.length)) {
      $('replace-note').textContent = unknownRound()
        ? 'Your saved round hasn’t loaded. Starting a new one may replace your previous round and its proof drafts.'
        : replaceNote;
      replace.returnValue = 'cancel';
      replace.showModal();
    } else startRound();
  });
  replace.addEventListener('close', () => {
    if (replace.returnValue === 'replace') startRound();
  });

  function startRound() {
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
  }

  function render(focus) {
    // A saved-set link opens setup once. Reloading after Start should resume the round.
    if (url.searchParams.has('pool')) {
      url.searchParams.delete('pool');
      history.replaceState(null, '', url.href);
    }
    panel.hidden = false;
    form.hidden = true;
    $('round-return').hidden = true;
    $('studio-guide').hidden = true;
    const entry = round.entries[round.index];
    const meter = $('round-meter');
    meter.hidden = !entry;
    if (entry) {
      const item = byKey.get(entry.key);
      meter.innerHTML = `Problem ${round.index + 1} of ${round.entries.length}
        <progress value="${round.index + 1}" max="${round.entries.length}" aria-label="Current problem"></progress>
        <button type="button" id="change-set">Change set</button>`;
      $('change-set').addEventListener('click', () => setup(true));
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
      first = null;
      setup(true);
    });
  }

  if (!requestedSet && round && round.index < round.entries.length) render(false);
  else setup();
})();
