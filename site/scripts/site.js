document.documentElement.classList.remove('no-js');
document.documentElement.classList.add('js');

const menuToggle = document.querySelector('.menu-toggle');
const siteMenu = document.querySelector('#site-menu');
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

if (menuToggle && siteMenu) {
  const menuToggleLabel = menuToggle.querySelector('.sr-only');
  const setMenuOpen = (isOpen, restoreFocus = false) => {
    siteMenu.classList.toggle('is-open', isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    if (menuToggleLabel) {
      menuToggleLabel.textContent = isOpen ? 'Close navigation' : 'Open navigation';
    }
    if (restoreFocus) menuToggle.focus();
  };

  menuToggle.addEventListener('click', () => {
    setMenuOpen(!siteMenu.classList.contains('is-open'));
  });

  siteMenu.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('a')) return;
    setMenuOpen(false);
  });

  document.addEventListener('click', (event) => {
    if (!siteMenu.classList.contains('is-open') || !(event.target instanceof Node)) return;
    if (siteMenu.contains(event.target) || menuToggle.contains(event.target)) return;
    setMenuOpen(false);
  });

  document.addEventListener('focusin', (event) => {
    if (siteMenu.contains(event.target) || menuToggle.contains(event.target)) return;
    if (siteMenu.classList.contains('is-open')) setMenuOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !siteMenu.classList.contains('is-open')) return;
    setMenuOpen(false, true);
  });

  window.matchMedia('(min-width: 801px)').addEventListener('change', (event) => {
    if (event.matches) setMenuOpen(false);
  });
  window.addEventListener('pagehide', () => setMenuOpen(false));
}

const contents = document.querySelector('.legal-toc details');
if (contents) {
  const wide = window.matchMedia('(min-width: 1001px)');
  contents.open = wide.matches;
  wide.addEventListener('change', () => { contents.open = wide.matches; });

  const closeOutside = (event) => {
    if (!wide.matches && !contents.contains(event.target)) contents.open = false;
  };
  document.addEventListener('click', closeOutside);
  document.addEventListener('focusin', closeOutside);
  contents.addEventListener('click', (event) => {
    if (!wide.matches && event.target.closest('a')) contents.open = false;
  });
  contents.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !contents.open) return;
    contents.open = false;
    contents.querySelector('summary').focus();
  });
}

// Include studio links inside Lucky Hall's shadow root in the background fade.
if (document.body.matches('.lhb-page, .skitch-page')) {
  document.addEventListener('click', (event) => {
    const link = event.composedPath().find((node) => node instanceof HTMLAnchorElement);
    if (
      !link?.hasAttribute('href')
      || event.defaultPrevented
      || event.button !== 0
      || event.metaKey
      || event.ctrlKey
      || event.shiftKey
      || event.altKey
      || link.hasAttribute('download')
      || reducedMotionQuery.matches
    ) return;
    if (link.target && link.target !== '_self') return;

    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || (url.hash && url.pathname === window.location.pathname)) return;

    event.preventDefault();
    document.body.classList.add('page-is-leaving');
    window.setTimeout(() => { window.location.href = url.href; }, 180);
  });
}

window.addEventListener('pageshow', () => {
  document.body.classList.remove('page-is-leaving');
});

function playOnceInView(element, play, threshold = 0) {
  if (!('IntersectionObserver' in window) || reducedMotionQuery.matches) return;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || entry.intersectionRatio < threshold) return;
    observer.disconnect();
    if (!reducedMotionQuery.matches) play();
  }, { threshold });
  observer.observe(element);
}

const noHover = window.matchMedia('(hover: none)');
const sketchbook = document.querySelector('.sketchbook');
if (sketchbook && noHover.matches) {
  playOnceInView(sketchbook, () => sketchbook.classList.add('is-drawn'), .55);
}

// Keep the illustrations static unless the browser can run the short effects.
function addIllustrationButton(scene, className, label, play) {
  const button = document.createElement('button');
  button.type = 'button';
  button.classList.add('play-target', className);
  button.setAttribute('aria-label', label);
  const hint = document.createElement('span');
  hint.className = 'play-hint';
  hint.textContent = label;
  button.append(hint);
  scene.append(button);

  // Introduce just one action per scene on touchscreens.
  if (noHover.matches) {
    const target = scene.querySelector('.paper-plane') || button;
    playOnceInView(target, () => {
      if (target.matches('.is-playing, :focus-visible')) return;
      target.querySelector('.play-hint').animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 1 }, { opacity: 0 }], {
        delay: 750, duration: 2400,
      });
    });
  }

  let reset;
  button.addEventListener('click', (event) => {
    const bounds = button.getBoundingClientRect();
    const x = event.detail ? event.clientX - bounds.left : bounds.width / 2;
    const y = event.detail ? event.clientY - bounds.top : bounds.height / 2;
    window.clearTimeout(reset);
    hint.getAnimations().forEach(animation => animation.cancel());
    button.classList.add('is-playing');
    hint.textContent = play(button, x, y) || label;
    reset = window.setTimeout(() => {
      button.classList.remove('is-playing');
      hint.textContent = label;
    }, 1200);
  });
}

function particle(layer, frames, delay) {
  const dot = document.createElement('i');
  layer.append(dot);
  const still = reducedMotionQuery.matches;
  const animation = dot.animate(still ? [frames[1], frames[1]] : frames, {
    delay: still ? 0 : delay,
    duration: still ? 850 : 1050,
    easing: 'ease-out',
    fill: 'backwards',
  });
  animation.onfinish = animation.oncancel = () => dot.remove();
}

const studioHero = document.querySelector('.studio-hero');
if (studioHero && Element.prototype.animate) {
  addIllustrationButton(studioHero, 'pet-cat', 'Pet the cat', (button, x, y) => {
    button.querySelectorAll('i').forEach(dot => dot.remove());
    for (let i = -2; i <= 2; i++) {
      const dx = i * 26;
      const lift = 55 + Math.random() * 40;
      particle(button, [
        { transform: `translate(${x}px, ${y}px) rotate(45deg) scale(.1)`, opacity: 0 },
        { transform: `translate(${x + dx}px, ${y - lift * .58}px) rotate(${45 + i * 7}deg)`, opacity: 1 },
        { transform: `translate(${x + dx * 1.6}px, ${y - lift}px) rotate(45deg) scale(.5)`, opacity: 0 },
      ], Math.abs(i) * 65);
    }
    return 'Purrr…';
  });
}

const garden = document.querySelector('.garden');
if (garden && Element.prototype.animate) {
  addIllustrationButton(garden, 'water-plant', 'Water the plant', () => {
    garden.classList.add('in-bloom');
    garden.classList.toggle('rosy');
    return 'In bloom!';
  });
}

const skyline = document.querySelector('.skyline');
if (skyline && Element.prototype.animate) {
  const effects = document.createElement('div');
  effects.className = 'sky-effects';
  effects.setAttribute('aria-hidden', 'true');
  skyline.append(effects);
  const launch = (x, height, delay = 0) => {
    if (effects.childElementCount >= 96) return;
    const y = effects.clientHeight - height;
    const radius = Math.min(65, effects.clientWidth * .115);
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12;
      const distance = radius * (i % 2 ? .64 : 1);
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance;
      particle(effects, [
        { transform: `translate(${x}px, ${y}px) scale(.2)`, opacity: 0 },
        { transform: `translate(${x + dx}px, ${y + dy}px)`, opacity: 1, offset: .42 },
        { transform: `translate(${x + dx * 1.4}px, ${y + dy * 1.4 + 32}px) scale(.2)`, opacity: 0 },
      ], delay + i % 3 * 35);
    }
  };
  const showSky = () => {
    const width = effects.clientWidth;
    const height = Math.max(108, width * .12);
    launch(width * .15, height);
    launch(width * .85, height + 28, 340);
  };
  addIllustrationButton(skyline, 'light-sky', 'Light up the sky', (button, x) => {
    // Keep bursts clear of the invitation and button in the middle.
    const width = button.offsetWidth;
    if (Math.abs(x - width / 2) < 140) showSky();
    else launch(x, button.offsetHeight + 55);
  });
  playOnceInView(skyline.querySelector('.light-sky'), showSky);
}

const emailLink = document.querySelector('.contact-email a');
const copyEmail = document.querySelector('.copy-email');
const copyStatus = document.querySelector('.copy-status');
if (emailLink && copyEmail && copyStatus && navigator.clipboard?.writeText) {
  let clearMessage;
  copyEmail.hidden = false;
  copyEmail.addEventListener('click', async () => {
    window.clearTimeout(clearMessage);
    try {
      await navigator.clipboard.writeText(emailLink.textContent.trim());
      copyStatus.textContent = 'Email address copied.';
    } catch {
      copyStatus.textContent = 'Select the address to copy it.';
    }
    clearMessage = window.setTimeout(() => { copyStatus.textContent = ''; }, 3000);
  });
}

const contactForm = document.querySelector('.contact-form');
if (contactForm) {
  const message = contactForm.querySelector('#message');
  const counter = contactForm.querySelector('.message-count');
  if (message && counter) {
    const updateCount = () => {
      const remaining = message.maxLength - message.value.length;
      counter.hidden = !message.value && document.activeElement !== message;
      counter.textContent = `${remaining.toLocaleString('en-US')} left`;
    };
    for (const event of ['input', 'focus', 'blur']) message.addEventListener(event, updateCount);
    contactForm.addEventListener('reset', () => queueMicrotask(updateCount));
    window.addEventListener('pageshow', updateCount);
  }

  const submitButton = contactForm.querySelector('button[type="submit"]');
  const submitLabel = submitButton?.querySelector('.submit-label') ?? submitButton;
  const formStatus = contactForm.querySelector('.form-status');
  const honeypot = contactForm.querySelector('input[name="_honey"]');
  const fields = contactForm.querySelectorAll('.form-field input, .form-field textarea');
  const cooldownMs = 60_000;
  const cooldownKey = 'kikibytes-contact-last-submission';
  let lastSendInTab = 0;

  if (submitButton && formStatus && honeypot) {
    const showStatus = (state, message) => {
      contactForm.dataset.state = state;
      formStatus.textContent = message;
    };
    const showSuccess = () => {
      contactForm.reset();
      submitButton.disabled = true;
      submitLabel.textContent = 'Message sent';
      showStatus('sent', 'Thanks — your message was submitted to KikiBytes Labs.');
    };

    contactForm.addEventListener('input', () => {
      if (contactForm.dataset.state !== 'sent') return;
      submitButton.disabled = false;
      submitLabel.textContent = 'Send message';
      showStatus('editing', '');
    });

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submitButton.disabled || !contactForm.reportValidity()) return;

      // This browser-side cooldown improves the experience; it is not an abuse-prevention boundary.
      let lastSubmission = lastSendInTab;
      try {
        lastSubmission = Math.max(lastSendInTab, Number(window.localStorage.getItem(cooldownKey)) || 0);
      } catch {
        // Private browsing or strict browser settings can block local storage.
      }
      const timeRemaining = cooldownMs - (Date.now() - lastSubmission);
      if (timeRemaining > 0) {
        showStatus('cooldown', `Please wait ${Math.ceil(timeRemaining / 1000)} seconds before sending another message.`);
        return;
      }

      if (honeypot.value) {
        showSuccess();
        return;
      }

      submitButton.disabled = true;
      fields.forEach(field => { field.readOnly = true; });
      submitLabel.textContent = 'Sending…';
      showStatus('sending', 'Sending your message…');

      const controller = new AbortController();
      const requestTimer = window.setTimeout(() => controller.abort(), 12_000);

      try {
        const response = await fetch('https://formsubmit.co/ajax/hello@kikibytes.com', {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(new FormData(contactForm))),
          signal: controller.signal,
        });
        const payload = await response.json();
        const submissionSucceeded = payload?.success === true || payload?.success === 'true';
        if (!response.ok || !submissionSucceeded) throw new Error('Form submission failed');

        lastSendInTab = Date.now();
        try {
          window.localStorage.setItem(cooldownKey, String(lastSendInTab));
        } catch {
          // Submission succeeds even when the optional browser-side cooldown cannot persist.
        }
        showSuccess();
      } catch (error) {
        submitButton.disabled = false;
        submitLabel.textContent = 'Send message';
        showStatus('error', error?.name === 'AbortError'
          ? 'Sending timed out. Please try again, or email hello@kikibytes.com directly.'
          : 'Your message couldn’t be sent. Please try again, or email hello@kikibytes.com directly.');
      } finally {
        window.clearTimeout(requestTimer);
        fields.forEach(field => { field.readOnly = false; });
      }
    });
  }
}
