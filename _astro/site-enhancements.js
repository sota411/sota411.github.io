/**
 * Site Enhancements — Navigation, Scroll, Contact/Footer
 */
(function () {
  /* --- Sticky nav background on scroll --- */
  var nav = document.querySelector('.site-nav');
  if (nav) {
    window.addEventListener('scroll', function () {
      if (window.scrollY > 40) {
        nav.classList.add('site-nav--scrolled');
      } else {
        nav.classList.remove('site-nav--scrolled');
      }
    }, { passive: true });
  }

  /* --- Smooth scroll with 60px offset --- */
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      if (this.closest('.Tomain')) return;
      var targetId = this.getAttribute('href');
      if (targetId === '#') return;
      var target = document.querySelector(targetId);
      if (!target) return;
      e.preventDefault();
      var top = target.getBoundingClientRect().top + window.scrollY - 60;
      window.scrollTo({ top: top, behavior: 'smooth' });

      // Close mobile menu if open
      var overlay = document.querySelector('.site-nav__overlay');
      var hamburger = document.querySelector('.site-nav__hamburger');
      if (overlay && overlay.classList.contains('site-nav__overlay--open')) {
        overlay.classList.remove('site-nav__overlay--open');
        hamburger.classList.remove('site-nav__hamburger--open');
        document.body.style.overflow = '';
      }
    });
  });

  /* --- Hamburger menu --- */
  var hamburger = document.querySelector('.site-nav__hamburger');
  var overlay = document.querySelector('.site-nav__overlay');
  if (hamburger && overlay) {
    var closeMenu = function () {
      overlay.classList.remove('site-nav__overlay--open');
      hamburger.classList.remove('site-nav__hamburger--open');
      document.body.style.overflow = '';
    };
    hamburger.addEventListener('click', function () {
      var isOpen = overlay.classList.toggle('site-nav__overlay--open');
      hamburger.classList.toggle('site-nav__hamburger--open');
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });
    // オーバーレイ背景クリックで閉じる
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) {
        closeMenu();
      }
    });
  }

  /* --- Contact section IntersectionObserver --- */
  var contactSection = document.querySelector('#contact');
  if (contactSection) {
    var contactObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            contactSection.classList.add('contact--visible');
            var ttl = contactSection.querySelector('.Ttl');
            if (ttl) ttl.classList.add('is-on');
            contactObserver.unobserve(contactSection);
          }
        });
      },
      { threshold: 0.15 }
    );
    contactObserver.observe(contactSection);
  }

  /* --- Back to top --- */
  var backToTop = document.querySelector('.site-footer__top a');
  if (backToTop) {
    backToTop.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* --- Mobile: fade out 3D canvas before About section --- */
  if (window.innerWidth < 1025) {
    var aboutEl = document.querySelector('.about');
    var layers1 = document.querySelector('.Layers_1');
    if (aboutEl && layers1) {
      layers1.style.transition = 'opacity 0.6s ease';
      var ticking = false;
      var checkCanvasVisibility = function () {
        var aboutTop = aboutEl.getBoundingClientRect().top;
        var vh = window.innerHeight;
        // Aboutセクションがビューポート内に見え始めたらフェードアウト
        var hidden = aboutTop < vh * 0.7;
        layers1.style.opacity = hidden ? '0' : '1';
        layers1.style.pointerEvents = hidden ? 'none' : '';
      };
      window.addEventListener('scroll', function () {
        if (!ticking) {
          requestAnimationFrame(function () {
            checkCanvasVisibility();
            ticking = false;
          });
          ticking = true;
        }
      }, { passive: true });
      checkCanvasVisibility();
    }
  }

  /* --- Mobile: lock scroll until 3D scene is ready --- */
  var lockCanvas = document.querySelector('#renderCanvas');
  var webglReadyForLock = !!(lockCanvas && window.WebGLRenderingContext);
  if (window.innerWidth < 1025 && lockCanvas && webglReadyForLock && document.body.dataset.babySceneReady !== 'true') {
    var sceneReady = false;
    var preventScroll = function (e) { e.preventDefault(); };
    // スクロールを無効化
    document.addEventListener('touchmove', preventScroll, { passive: false });
    document.addEventListener('wheel', preventScroll, { passive: false });
    window.scrollTo(0, 0);

    var unlock = function () {
      if (sceneReady) return;
      sceneReady = true;
      document.removeEventListener('touchmove', preventScroll);
      document.removeEventListener('wheel', preventScroll);
      document.body.removeEventListener('baby-scene-is-ready', unlock);
      document.body.removeEventListener('baby-splash-is-ready', unlock);
      window.removeEventListener('load', unlock);
    };

    document.body.addEventListener('baby-scene-is-ready', unlock, { once: true });
    document.body.addEventListener('baby-splash-is-ready', unlock, { once: true });
    window.addEventListener('load', unlock, { once: true });
  }

  /* --- FV 3D scene clearColor override via WebGL hook --- */
  var canvas = document.querySelector('#renderCanvas');
  if (canvas) {
    var patchGL = function () {
      var gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (gl) {
        var origClear = gl.clearColor.bind(gl);
        gl.clearColor = function (r, g, b, a) {
          // 元の黒→白遷移を維持しつつ、白の到達先を暖色(#f0ece6)にマッピング
          origClear(r * 0.941, g * 0.925, b * 0.902, a);
        };
      }
    };
    // Babylon初期化完了をポーリングで待つ（最大10秒）
    var attempts = 0;
    var maxAttempts = 100;
    var tryPatch = function () {
      attempts++;
      var gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (gl) {
        patchGL();
      } else if (attempts < maxAttempts) {
        setTimeout(tryPatch, 100);
      }
    };
    setTimeout(tryPatch, 200);
  }

})();
