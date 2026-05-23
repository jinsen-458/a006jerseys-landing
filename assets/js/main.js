document.addEventListener('DOMContentLoaded', function() {
  // Mobile menu
  var toggle = document.querySelector('.mobile-toggle');
  var nav = document.querySelector('.nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function() {
      if (nav.style.display === 'flex') {
        nav.style.display = '';
        return;
      }
      nav.style.display = 'flex';
      nav.style.position = 'absolute';
      nav.style.top = '56px';
      nav.style.left = '0';
      nav.style.right = '0';
      nav.style.background = 'rgba(10,10,10,0.98)';
      nav.style.padding = '20px';
      nav.style.flexDirection = 'column';
      nav.style.gap = '16px';
      nav.style.borderBottom = '1px solid #222';
    });
  }

  // Smooth scroll
  document.querySelectorAll('a[href^="#"]').forEach(function(a) {
    a.addEventListener('click', function(e) {
      var target = document.querySelector(this.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth' });
        if (nav.style.display === 'flex') nav.style.display = '';
      }
    });
  });

  // Infinite Feedback Carousel
  var track = document.getElementById('feedbackTrack');
  var dotsContainer = document.getElementById('scrollDots');
  if (!track || !dotsContainer) return;

  var realCards = track.querySelectorAll('.feedback-card');
  var totalReal = realCards.length;
  var clonesNeeded = 3; // show 3 at a time, so clone first 3

  // Clone first N cards and append to track
  for (var i = 0; i < clonesNeeded; i++) {
    var clone = realCards[i].cloneNode(true);
    track.appendChild(clone);
  }

  var totalCards = totalReal + clonesNeeded;
  var step = 0;
  var maxStep = totalReal; // 0..5 scroll normally, step 6 = jump to 0
  var timer;

  // Build dots
  for (var d = 0; d < totalReal; d++) {
    var dot = document.createElement('button');
    dot.className = 'scroll-dot';
    dot.setAttribute('aria-label', 'Review ' + (d + 1));
    (function(idx) {
      dot.addEventListener('click', function() { goTo(idx); });
    })(d);
    dotsContainer.appendChild(dot);
  }

  function goTo(idx) {
    step = idx;
    var card = track.querySelector('.feedback-card');
    var gap = 20;
    var cardWidth = card.offsetWidth;
    var offset = idx * (cardWidth + gap);
    track.style.transition = 'transform 0.5s ease';
    track.style.transform = 'translateX(-' + offset + 'px)';
    updateDots();
    resetTimer();
  }

  function updateDots() {
    var realIdx = step % totalReal;
    var allDots = dotsContainer.querySelectorAll('.scroll-dot');
    allDots.forEach(function(d, i) { d.classList.toggle('active', i === realIdx); });
  }

  function next() {
    step++;
    var card = track.querySelector('.feedback-card');
    var gap = 20;
    var cardWidth = card.offsetWidth;
    var offset = step * (cardWidth + gap);

    if (step >= maxStep) {
      // We've reached the clones, animate to them first
      track.style.transition = 'transform 0.5s ease';
      track.style.transform = 'translateX(-' + offset + 'px)';
      // After animation completes, jump back to real start
      setTimeout(function() {
        track.style.transition = 'none';
        track.style.transform = 'translateX(0)';
        step = 0;
        updateDots();
      }, 550);
    } else {
      track.style.transition = 'transform 0.5s ease';
      track.style.transform = 'translateX(-' + offset + 'px)';
    }
    updateDots();
    resetTimer();
  }

  function resetTimer() {
    clearInterval(timer);
    timer = setInterval(next, 4000);
  }

  goTo(0);
  timer = setInterval(next, 4000);

  // FAQ accordion
  document.querySelectorAll('.faq-q').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var expanded = this.getAttribute('aria-expanded') === 'true';
      var answer = this.nextElementSibling;
      var span = this.querySelector('span');

      document.querySelectorAll('.faq-q[aria-expanded="true"]').forEach(function(other) {
        if (other !== btn) {
          other.setAttribute('aria-expanded', 'false');
          other.nextElementSibling.hidden = true;
          var s = other.querySelector('span');
          if (s) s.textContent = s.textContent.replace(/^−/, '+');
        }
      });

      this.setAttribute('aria-expanded', String(!expanded));
      if (answer) answer.hidden = expanded;
      if (span) span.textContent = span.textContent.replace(expanded ? /^−/ : /^\+/, expanded ? '+' : '−');
    });
  });
});
