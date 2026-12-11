// Shared behaviour for every page of the site

// Start the case-study carousels now, so swiping works before any arrow is tapped
document.querySelectorAll('.case-carousel').forEach(function (el) {
  bootstrap.Carousel.getOrCreateInstance(el, { touch: true });
});

// Annotated screens: hovering (or tapping) a note lights up its box on the screen
document.querySelectorAll('.case-slide.annotated').forEach(function (slide) {
  function set(n) {
    slide.classList.toggle('has-active', !!n);
    slide.querySelectorAll('.hot, .notes-list li').forEach(function (el) {
      el.classList.toggle('is-active', !!n && el.getAttribute('data-n') === n);
    });
  }
  slide.querySelectorAll('.notes-list li').forEach(function (li) {
    li.addEventListener('mouseenter', function () { set(li.getAttribute('data-n')); });
    li.addEventListener('mouseleave', function () { set(null); });
    li.addEventListener('click', function () {
      set(li.classList.contains('is-active') ? null : li.getAttribute('data-n'));
    });
  });
});
// Click (or press Enter on) any project image to open it full size.
(function () {
  var selector = '.tile-media img, .feature-pane img, .case-slide:not(.cover-slide) img, .wire img';
  var modalEl  = document.getElementById('image-viewer');
  var bigImg   = modalEl.querySelector('.viewer-img');
  var caption  = modalEl.querySelector('.viewer-caption');
  var modal    = new bootstrap.Modal(modalEl);

  // Make every project image keyboard-reachable and announce it as a button
  document.querySelectorAll(selector).forEach(function (img) {
    img.classList.add('zoomable');
    img.setAttribute('tabindex', '0');
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', 'View larger: ' + (img.alt || 'project image'));
  });

  var prevBtn  = modalEl.querySelector('.viewer-prev');
  var nextBtn  = modalEl.querySelector('.viewer-next');
  var counter  = modalEl.querySelector('.viewer-count');
  var group    = [];   // the images you can step through
  var index    = 0;

  // Images in the same case-study carousel step together; every other
  // project image (logos, featured work) forms one group of its own.
  function groupFor(img) {
    var carousel = img.closest('.case-carousel');
    var all = Array.prototype.slice.call(document.querySelectorAll(selector));
    return all.filter(function (other) {
      return carousel ? other.closest('.case-carousel') === carousel
                      : !other.closest('.case-carousel');
    });
  }

  function backgroundBehind(el) {
    for (var node = el.parentElement; node; node = node.parentElement) {
      var bg = getComputedStyle(node);
      if (bg.backgroundImage !== 'none') return bg.backgroundImage;
      if (bg.backgroundColor && bg.backgroundColor !== 'transparent' &&
          !/rgba\(.*,\s*0\)$/.test(bg.backgroundColor)) return bg.backgroundColor;
    }
    return '#FFFFFF';
  }

  function show(img, direction) {
    bigImg.src = img.currentSrc || img.src;
    bigImg.alt = img.alt;
    // Show it on the background it sits on in the page (the nearest one that isn't
    // transparent), so images with see-through backgrounds stay readable
    bigImg.style.background = backgroundBehind(img);
    // Logos fill their image edge to edge, so give them room in the viewer
    bigImg.classList.toggle('is-logo', !!img.closest('.tile-media, .feature-pane'));
    caption.textContent = img.alt;

    var many = group.length > 1;
    prevBtn.hidden = nextBtn.hidden = !many;
    counter.textContent = many ? (index + 1) + ' / ' + group.length : '';

    // Slide the new image in from the side you moved towards
    if (direction && bigImg.animate) {
      bigImg.animate([
        { transform: 'translateX(' + (direction * 32) + 'px)', opacity: 0 },
        { transform: 'none', opacity: 1 }
      ], { duration: 200, easing: 'cubic-bezier(0.25, 1, 0.5, 1)' });
    }
  }

  function open(img) {
    group = groupFor(img);
    index = Math.max(0, group.indexOf(img));
    show(img, 0);
    modal.show();
  }

  function step(direction) {
    if (group.length < 2) return;
    index = (index + direction + group.length) % group.length;
    show(group[index], direction);
  }

  prevBtn.addEventListener('click', function () { step(-1); });
  nextBtn.addEventListener('click', function () { step(1); });

  // A swipe across a carousel shouldn't also count as a tap that opens the viewer
  var downX = 0, downY = 0;
  document.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; }, true);

  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest(selector);
    if (!img) return;
    if (Math.abs(e.clientX - downX) > 10 || Math.abs(e.clientY - downY) > 10) return;
    open(img);
  });

  // Swipe left or right in the full-size viewer to step through images
  var sx = null, sy = 0;
  modalEl.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  modalEl.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  });

  document.addEventListener('keydown', function (e) {
    if (modalEl.classList.contains('show')) {
      if (e.key === 'ArrowLeft')  { e.preventDefault(); step(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches(selector)) {
      e.preventDefault();
      open(e.target);
    }
  });

  // On closing, move the carousel underneath to the image you ended on
  modalEl.addEventListener('hide.bs.modal', function () {
    var img = group[index];
    var carousel = img && img.closest('.case-carousel');
    if (!carousel) return;
    var items = Array.prototype.slice.call(carousel.querySelectorAll('.carousel-item'));
    var slide = items.indexOf(img.closest('.carousel-item'));
    if (slide > -1) bootstrap.Carousel.getOrCreateInstance(carousel).to(slide);
  });

  // Clear the image after closing so the old one doesn't flash next time
  modalEl.addEventListener('hidden.bs.modal', function () {
    bigImg.src = '';
  });
})();

// Smooth in-page scrolling for # links (always animated)
// and closes the mobile menu after a link is clicked.
(function () {
  function jump(y) {
    window.scrollTo({ top: y, behavior: 'instant' });
  }

  function ease(t) {
    return t < 0.5
      ? 4 * t * t * t
      : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function glide(to) {
    var box  = document.scrollingElement || document.documentElement;
    var from = box.scrollTop;
    var dist = to - from;
    var dur  = Math.min(1100, 450 + Math.abs(dist) * 0.25);
    var t0   = null;

    if (Math.abs(dist) < 2) {
      jump(to);
      return;
    }

    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      jump(from + dist * ease(p));
      if (p < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;

    var id = a.getAttribute('href').slice(1);
    var target = id ? document.getElementById(id) : null;
    if (id && !target) return;

    e.preventDefault();

    // Close the mobile menu if it's open
    var nav = document.getElementById('site-nav');
    if (nav && nav.classList.contains('show') && window.bootstrap) {
      window.bootstrap.Collapse.getOrCreateInstance(nav).hide();
    }

    var top = target ? target.getBoundingClientRect().top + window.pageYOffset : 0;
    glide(Math.max(0, top));

    if (id) history.replaceState(null, '', '#' + id);
  });
})();
