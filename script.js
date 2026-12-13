// Progressive enhancements only. The page reads in full without this file.
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Header. It is clear over the top of the hero and frosted once the page
  // moves. The name appears when the hero title has scrolled out of view.
  const header = document.querySelector('.site-header');
  const heroWord = document.querySelector('.hero-word');
  const updateHeader = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 4);
    header.classList.toggle('has-brand', !heroWord || heroWord.getBoundingClientRect().bottom < header.offsetHeight);
  };

  // Nav highlight. It rests on the section in view, glides to a link under the
  // pointer or keyboard focus, and goes straight to a link that was clicked.
  const list = document.querySelector('.navigation ul');
  const links = [...document.querySelectorAll('.navigation li a[href^="#"]')];
  const stops = links
    .map((link) => ({ link, section: document.querySelector(link.getAttribute('href')) }))
    .filter((stop) => stop.section);

  let current = null; // link for the section in view
  let pointed = null; // link under the pointer or keyboard focus
  let locked = false; // true while a clicked link's scroll is still running
  let lockTimer = 0;

  const placePill = () => {
    if (!list) return;
    const target = pointed || current;
    if (!target) {
      list.classList.remove('has-pill');
      return;
    }
    const appearing = !list.classList.contains('has-pill');
    if (appearing) list.classList.add('pill-jump');
    list.style.setProperty('--pill-x', `${target.offsetLeft}px`);
    list.style.setProperty('--pill-w', `${target.offsetWidth}px`);
    if (appearing) {
      void list.offsetWidth; // apply the new place before transitions return
      list.classList.remove('pill-jump');
    }
    list.classList.add('has-pill');
  };

  const setCurrent = (next) => {
    if (next === current) return;
    current = next;
    links.forEach((link) => {
      if (link === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    // On a phone the links scroll sideways: keep the current one centred.
    if (current && list && list.scrollWidth > list.clientWidth) {
      list.scrollTo({ left: current.offsetLeft - list.clientWidth / 2 + current.offsetWidth / 2, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }
    placePill();
  };

  const updateCurrent = () => {
    if (locked) return;
    const line = window.innerHeight * 0.4;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    let next = null;
    stops.forEach((stop) => {
      if (stop.section.getBoundingClientRect().top <= line) next = stop.link;
    });
    if (atBottom && stops.length) next = stops[stops.length - 1].link;
    setCurrent(next);
  };

  // A clicked link keeps the highlight until its scroll has settled, so the
  // highlight does not step through every section passed on the way. The
  // browser's scrollend event ends the hold; the timer covers browsers
  // without it and clicks that cause no scroll.
  const hasScrollEnd = 'onscrollend' in window;
  const releaseLock = () => {
    clearTimeout(lockTimer);
    if (!locked) return;
    locked = false;
    updateCurrent();
  };
  const holdLock = (wait) => {
    clearTimeout(lockTimer);
    lockTimer = setTimeout(releaseLock, wait);
  };
  if (hasScrollEnd) window.addEventListener('scrollend', releaseLock);

  links.forEach((link) => {
    link.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch') return;
      pointed = link;
      placePill();
    });
    link.addEventListener('focus', () => {
      if (!link.matches(':focus-visible')) return;
      pointed = link;
      placePill();
    });
    link.addEventListener('blur', () => {
      if (pointed !== link) return;
      pointed = null;
      placePill();
    });
    link.addEventListener('click', () => {
      pointed = null;
      locked = true;
      holdLock(2000);
      setCurrent(link);
      placePill();
    });
  });
  if (list) list.addEventListener('pointerleave', () => { pointed = null; placePill(); });

  let ticking = false;
  const onScroll = () => {
    if (locked) holdLock(hasScrollEnd ? 800 : 300);
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; updateHeader(); updateCurrent(); });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { onScroll(); placePill(); }, { passive: true });
  updateHeader();
  updateCurrent();
  // Link widths change when the web font arrives.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placePill);

  // One screen per scroll. Where the panels are full screens (the same test as
  // the "Full screens" block in styles.css), a push of the wheel or trackpad,
  // or an arrow key, moves to the next panel however small the push was. The
  // stylesheet's scroll snapping still covers touch, the scrollbar and a page
  // without this script. A panel taller than the window is left to scroll
  // normally until its edge is reached.
  const screens = window.matchMedia('(min-width: 54rem) and (min-height: 40rem)');
  const panels = [...document.querySelectorAll('.hero, .panel')];
  let busy = false; // a move between panels is running
  let coasting = false; // swallowing what is left of the push that caused it
  let busyTimer = 0;
  let lastWheel = 0;
  let lastSize = 0;
  let pushed = 0;

  // The panel under the top edge of the window, and the one to move to.
  const nextPanel = (direction) => {
    let index = 0;
    panels.forEach((panel, i) => { if (panel.getBoundingClientRect().top <= 1) index = i; });
    const box = panels[index].getBoundingClientRect();
    if (direction > 0 && box.bottom > window.innerHeight + 1) return null;
    if (direction < 0 && box.top < -1) return null;
    return panels[index + direction] || null;
  };

  const endMove = () => {
    clearTimeout(busyTimer);
    if (!busy) return;
    busy = false;
    coasting = true;
  };
  const watchMove = (wait) => {
    clearTimeout(busyTimer);
    busyTimer = setTimeout(endMove, wait);
  };
  if (hasScrollEnd) window.addEventListener('scrollend', endMove);
  window.addEventListener('scroll', () => { if (busy) watchMove(hasScrollEnd ? 1000 : 160); }, { passive: true });

  const moveTo = (panel, direction) => {
    const box = panel.getBoundingClientRect();
    // Going back into a panel taller than the window lands on its end.
    const offset = direction > 0 ? box.top : Math.max(box.top, box.bottom - window.innerHeight);
    busy = true;
    watchMove(1200);
    window.scrollTo({ top: window.scrollY + offset, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  };

  window.addEventListener('wheel', (event) => {
    // A wheel event that cannot be cancelled is already scrolling the page:
    // leave that one to the browser and its snapping.
    if (!screens.matches || !event.cancelable || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? window.innerHeight : 1;
    const size = Math.abs(event.deltaY) * unit;
    const gap = event.timeStamp - lastWheel;
    // A new push starts after a pause, or when the wheel speeds up again.
    const fresh = gap > 160 || size > lastSize * 1.5 + 6;
    lastWheel = event.timeStamp;
    lastSize = size;

    if (busy || (coasting && !fresh)) {
      event.preventDefault();
      return;
    }
    coasting = false;
    if (gap > 160) pushed = 0;

    const direction = Math.sign(event.deltaY);
    const target = nextPanel(direction);
    if (!target) {
      pushed = 0;
      return;
    }
    event.preventDefault();
    pushed += event.deltaY * unit;
    if (Math.abs(pushed) < 24) return;
    pushed = 0;
    moveTo(target, direction);
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (!screens.matches || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    // Form controls keep their own keys: the feature demos use the arrows.
    if (event.target.closest && event.target.closest('input, textarea, select, button, [contenteditable]')) return;
    let direction = 0;
    if (event.key === 'ArrowDown' || event.key === 'PageDown' || (event.key === ' ' && !event.shiftKey)) direction = 1;
    else if (event.key === 'ArrowUp' || event.key === 'PageUp' || (event.key === ' ' && event.shiftKey)) direction = -1;
    if (!direction) return;
    if (busy) {
      event.preventDefault();
      return;
    }
    const target = nextPanel(direction);
    if (!target) return;
    event.preventDefault();
    moveTo(target, direction);
  });

  // Nudge the hero hanger so it swings from its peg again.
  const stage = document.querySelector('.hero-stage');
  const shot = document.querySelector('.hero-shot');
  if (stage && shot && shot.animate) {
    let swinging = false;
    const nudge = (direction) => {
      if (reduceMotion.matches || swinging) return;
      swinging = true;
      const frames = [0, 2.6, -1.7, 1, -0.45, 0.15, 0].map((deg) => ({ transform: `rotate(${deg * direction}deg)` }));
      const swing = shot.animate(frames, { duration: 2400, easing: 'ease-in-out' });
      swing.onfinish = swing.oncancel = () => { swinging = false; };
    };
    const directionOf = (event) => {
      const box = stage.getBoundingClientRect();
      return event.clientX < box.left + box.width / 2 ? 1 : -1;
    };
    stage.addEventListener('pointerenter', (event) => nudge(directionOf(event)));
    stage.addEventListener('click', (event) => nudge(directionOf(event)));
  }

  // Draw the journey curve and hang the survey racks as they scroll into view.
  // Armed only after the first scroll, and only for blocks still below the
  // fold, so a static capture of the page always shows the finished state.
  const reveals = [...document.querySelectorAll('[data-reveal]')];
  if (reveals.length && 'IntersectionObserver' in window && !reduceMotion.matches) {
    const arm = () => {
      const reveal = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          reveal.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -18% 0px', threshold: 0.1 });

      reveals.forEach((block) => {
        if (block.getBoundingClientRect().top < window.innerHeight * 0.9) return;
        block.querySelectorAll('.rack').forEach((rack) => {
          rack.querySelectorAll('i').forEach((hanger, index) => hanger.style.setProperty('--i', index));
        });
        block.classList.add('is-armed');
        reveal.observe(block);
      });
    };
    window.addEventListener('scroll', arm, { once: true, passive: true });
  }
})();
