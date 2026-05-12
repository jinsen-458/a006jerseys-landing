document.addEventListener('DOMContentLoaded', function() {
  var toggle = document.querySelector('.mobile-toggle');
  var nav = document.querySelector('.nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function() {
      nav.style.display = nav.style.display === 'flex' ? '' : 'flex';
      if (nav.style.display === 'flex') {
        nav.style.position = 'absolute';
        nav.style.top = '56px';
        nav.style.left = '0';
        nav.style.right = '0';
        nav.style.background = 'rgba(10,10,10,0.98)';
        nav.style.padding = '20px';
        nav.style.flexDirection = 'column';
        nav.style.gap = '16px';
        nav.style.borderBottom = '1px solid #222';
      }
    });
  }

  document.querySelectorAll('a[href^="#"]').forEach(function(a) {
    a.addEventListener('click', function(e) {
      var target = document.querySelector(this.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth' });
        if (nav.style.display === 'flex') {
          nav.style.display = '';
        }
      }
    });
  });

  // Feedback Carousel
  var track = document.getElementById('feedbackTrack');
  var dots = document.getElementById('scrollDots');
  if (track && dots) {
    var cards = track.querySelectorAll('.feedback-card');
    var total = cards.length;
    var current = 0;
    var timer;

    for (var i = 0; i < total; i++) {
      var dot = document.createElement('button');
      dot.className = 'scroll-dot';
      dot.setAttribute('aria-label', 'Review ' + (i + 1));
      dot.addEventListener('click', (function(idx) {
        return function() { goTo(idx); };
      })(i));
      dots.appendChild(dot);
    }

    function goTo(idx) {
      current = idx;
      var card = cards[0];
      var gap = 20;
      var offset = idx * (card.offsetWidth + gap);
      track.style.transform = 'translateX(-' + offset + 'px)';
      var allDots = dots.querySelectorAll('.scroll-dot');
      allDots.forEach(function(d, i) { d.classList.toggle('active', i === idx); });
      resetTimer();
    }

    function next() {
      var nextIdx = (current + 1) % total;
      goTo(nextIdx);
    }

    function resetTimer() {
      clearInterval(timer);
      timer = setInterval(next, 4000);
    }

    goTo(0);
    timer = setInterval(next, 4000);
  }
});
