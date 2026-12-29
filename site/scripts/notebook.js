// The illustrated notebook remains a working clue link without the reader.
(() => {
  const cover = document.querySelector('.prototype');
  const dialog = document.querySelector('.lolo-story');
  if (!cover || !dialog?.showModal) return;
  const book = dialog.querySelector('.story-book');
  const pages = book.querySelector('.story-pages');
  const spreads = [...pages.querySelectorAll('.story-spread')];
  const tabs = [...book.querySelectorAll('[data-story]')];
  const chapters = tabs.map(tab => spreads.filter(spread => spread.dataset.member === tab.dataset.story));
  const flyleaf = pages.querySelector('.story-flyleaf');
  const next = pages.querySelector('.story-next');
  const back = pages.querySelector('.story-back');
  const counter = pages.querySelector('.story-count');
  const close = book.querySelector('.story-close');
  const escape = book.querySelector('.story-escape');
  const rings = pages.querySelector('.story-rings');
  const clue = cover.querySelector('.story-home');
  const opener = document.createElement('button');
  opener.type = 'button';
  opener.className = 'story-opener';
  opener.setAttribute('aria-haspopup', 'dialog');
  const title = document.createElement('span');
  title.textContent = 'Meet the lab crew';
  const thumbnail = clue.querySelector('img');
  thumbnail.alt = '';
  opener.append(thumbnail, title);
  cover.append(opener);
  clue.removeAttribute('aria-label');
  clue.textContent = 'Follow Lolo’s clue →';
  pages.querySelector('.story-clue').append(clue);
  for (let i = 0; i < 8; i++) rings.append(document.createElement('i'));

  const still = reducedMotionQuery;
  let page = 0, turning = false, closing = false;
  // Only reveal the new side of the binding once the sheet lands.
  const binding = rings.cloneNode(true);
  binding.classList.add('story-binding');
  let clearTurn;
  let motions = [];
  const animate = (el, frames, timing) => {
    if (!still.matches && el.animate) motions.push(el.animate(frames, {...timing, fill: 'both'}));
  };
  function finish() {
    for (const animation of motions) animation.cancel();
    motions = [];
    spreads.forEach((spread, index) => {
      spread.hidden = page !== index;
      spread.inert = page !== index;
      spread.classList.toggle('reading', index === page && dialog.open);
    });
    clearTurn?.();
    clearTurn = null;
    flyleaf.hidden = true;
    turning = false;
  }
  function update() {
    back.disabled = page === 0;
    const last = page === spreads.length-1;
    next.textContent = last ? '✓' : '→';
    next.setAttribute('aria-label', last ? 'Finish story' : 'Next page');
    const current = spreads[page];
    const chapter = chapters.find(group => group.includes(current));
    const tab = tabs[chapters.indexOf(chapter)];
    for (const button of tabs) button.setAttribute('aria-pressed', String(button === tab));
    counter.textContent = (chapter.indexOf(current) + 1) + ' / ' + chapter.length;
    const heading = current.querySelector('h2');
    dialog.setAttribute('aria-labelledby', heading.id);
    if (!last && current === chapter.at(-1)) {
      const chapterTitle = chapters[chapters.indexOf(chapter) + 1][0].querySelector('small');
      next.setAttribute('aria-label', 'Read ' + chapterTitle.textContent);
    }
  }
  function read(index, opening = false) {
    if (turning || closing || !spreads[index]) return;
    const old = spreads[page];
    const incoming = spreads[index];
    const forward = index > page;
    page = index;
    turning = true;
    old.inert = old !== incoming;
    if (opening) old.hidden = old !== incoming;
    incoming.hidden = false;
    incoming.inert = false;
    incoming.querySelector('.story-layout').scrollTop = 0;
    const single = getComputedStyle(incoming).display !== 'contents';
    if (opening) {
      const from = thumbnail.getBoundingClientRect();
      const to = book.getBoundingClientRect();
      const dx = from.left + from.width/2 - to.left - to.width/2;
      const dy = from.top + from.height/2 - to.top - to.height/2;
      animate(book, [
        { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(-7deg) scale(' + from.width/to.width + ')', opacity: 0 },
        { opacity: 1, offset: .24 },
        { transform: 'none', opacity: 1 }
      ], { duration: 385, easing: 'cubic-bezier(.15,.7,.22,1)' });
      flyleaf.hidden = false;
    }
    const left = !forward && !opening;
    const front = opening ? flyleaf : single ? (forward ? old : incoming)
      : old.querySelector(left ? '.story-art' : '.story-copy');
    clearTurn = window.turnPaper?.({
      pages, front, single, opening, binding, finish,
      forward: forward || opening,
      reverse: single ? null : incoming.querySelector(left ? '.story-copy' : '.story-art'),
      channel: 'story'
    });
    if (!page && document.activeElement === back) next.focus({preventScroll:true});
    update();
    if (!clearTurn) finish();
  }
  function shut() {
    if (!dialog.open || closing) return;
    closing = true;
    finish();
    window.playSiteSound?.stop('story');
    const end = () => {
      dialog.close();
      finish();
      closing = false;
      opener.focus({ preventScroll: true });
    };
    animate(book, [{ opacity: 1 }, { transform: 'translateY(10px) scale(.94)', opacity: 0 }],
      { duration: 160, easing: 'ease-in' });
    if (motions.length) motions[0].onfinish = end;
    else end();
  }
  function openStory(index) {
    escape.hidden = !window.openCircuit;
    // Start loading the other drawings only once the reader opens.
    dialog.showModal();
    for (const drawing of pages.querySelectorAll('.story-drawing')) drawing.loading = 'eager';
    read(index, true);
    next.focus({ preventScroll:true });
  }
  opener.addEventListener('click', () => openStory(0));
  escape.addEventListener('click', () => {
    if (closing) return;
    dialog.addEventListener('close', () => {
      const stage = document.querySelector('.circuit-stage');
      if (!stage.classList.contains('playing')) window.openCircuit();
      else stage.querySelector('.circuit-board').focus({ preventScroll: true });
      stage.closest('.studio-hero').scrollIntoView({ block: 'center' });
    }, { once: true });
    shut();
  });
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      if (closing) return;
      if (turning) finish();
      const first = spreads.indexOf(chapters[index][0]);
      if (first !== page) read(first);
    });
  });
  const story = new URLSearchParams(location.search).get('story');
  const start = spreads.findIndex(spread => spread.dataset.member === story);
  if (start >= 0) window.addEventListener('load', () => {
    if (!dialog.open) openStory(start);
  }, { once: true });
  next.addEventListener('click', () => {
    if (!turning) page === spreads.length-1 ? shut() : read(page+1);
  });
  back.addEventListener('click', () => read(page-1));
  close.addEventListener('click', shut);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) shut();
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    shut();
  });
  dialog.addEventListener('keydown', event => {
    if (!['ArrowRight','ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    if (tabs.includes(event.target)) {
      const tab = tabs[(tabs.indexOf(event.target) + step + tabs.length) % tabs.length];
      tab.focus();
      tab.click();
    } else read(page + step);
  });
  let touch;
  pages.addEventListener('touchstart', event => { touch = event.touches[0]; }, {passive:true});
  pages.addEventListener('touchend', event => {
    if (!touch || event.touches.length) return;
    const last = event.changedTouches[0];
    const dx = last.clientX - touch.clientX;
    const dy = last.clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(42,Math.abs(dy)*1.4)) read(page + (dx < 0 ? 1 : -1));
    touch = null;
  });
  pages.addEventListener('click', event => {
    if (event.target.closest('button,a') || turning || getSelection()?.toString()) return;
    const box = pages.getBoundingClientRect();
    const left = event.clientX < box.left + box.width*.45;
    if (page && left) read(page-1);
    else if (page < spreads.length-1) read(page+1);
  });
  clue.addEventListener('click', () => {
    dialog.close();
    finish();
  });
  window.addEventListener('resize', () => { if (turning) finish(); });
  still.addEventListener('change', () => { if (turning) finish(); });
  window.addEventListener('pagehide', () => {
    if (dialog.open) dialog.close();
    closing = false;
    finish();
  });
})();
