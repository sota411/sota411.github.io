/**
 * Articles Section — Scroll-triggered animations via IntersectionObserver
 * Adds .articles--visible to section and .is-on to .Ttl when visible
 */
(function () {
  /* --- Debug: log the current scroll position from the top of the page --- */
  var isLocalDebugHost =
    window.location.protocol === 'file:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  var isScrollDebugEnabled =
    isLocalDebugHost || new URLSearchParams(window.location.search).get('debugScroll') === '1';

  if (isScrollDebugEnabled) {
    var scrollDebugTicking = false;
    var lastScrollDebugKey = '';
    var scrollDebugPanel = document.createElement('div');
    scrollDebugPanel.setAttribute('aria-hidden', 'true');
    scrollDebugPanel.style.position = 'fixed';
    scrollDebugPanel.style.right = '12px';
    scrollDebugPanel.style.bottom = '12px';
    scrollDebugPanel.style.zIndex = '2147483647';
    scrollDebugPanel.style.padding = '8px 10px';
    scrollDebugPanel.style.border = '1px solid rgba(255, 255, 255, 0.22)';
    scrollDebugPanel.style.borderRadius = '6px';
    scrollDebugPanel.style.background = 'rgba(24, 24, 27, 0.88)';
    scrollDebugPanel.style.color = '#fafafa';
    scrollDebugPanel.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    scrollDebugPanel.style.fontSize = '12px';
    scrollDebugPanel.style.lineHeight = '1.45';
    scrollDebugPanel.style.pointerEvents = 'none';
    scrollDebugPanel.style.whiteSpace = 'nowrap';
    document.body.appendChild(scrollDebugPanel);

    function logScrollPosition(source) {
      scrollDebugTicking = false;

      var scrollingElement = document.scrollingElement || document.documentElement;
      var scrollTop = Math.round(scrollingElement.scrollTop);
      var maxScrollTop = Math.max(0, scrollingElement.scrollHeight - window.innerHeight);
      var progress = maxScrollTop === 0 ? 100 : Math.round((scrollTop / maxScrollTop) * 1000) / 10;
      var key = scrollTop + ':' + maxScrollTop + ':' + progress;
      var panelText = 'Scroll ' + scrollTop + 'px / ' + maxScrollTop + 'px (' + progress + '%)';
      var text =
        '[scroll-position] source=' +
        source +
        ' top=' +
        scrollTop +
        'px max=' +
        maxScrollTop +
        'px progress=' +
        progress +
        '%';

      scrollDebugPanel.textContent = panelText;
      if (key === lastScrollDebugKey) return;
      lastScrollDebugKey = key;
      console.log(text);
    }

    function requestScrollPositionLog(event) {
      if (scrollDebugTicking) return;
      scrollDebugTicking = true;
      window.requestAnimationFrame(function () {
        logScrollPosition(event.type);
      });
    }

    logScrollPosition('init');
    window.addEventListener('scroll', requestScrollPositionLog, { passive: true });
    window.addEventListener('resize', requestScrollPositionLog);
    window.addEventListener('pageshow', requestScrollPositionLog);
  }

  var section = document.querySelector('#articles');

  if (section) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            section.classList.add('articles--visible');
            var ttl = section.querySelector('.Ttl');
            if (ttl) ttl.classList.add('is-on');
            observer.unobserve(section);
          }
        });
      },
      { threshold: 0.15 }
    );

    observer.observe(section);
  }

  var toc = document.querySelector('.article-page__toc');
  if (!toc) return;

  var headings = Array.prototype.slice.call(document.querySelectorAll('.article-page__body h2[id]'));
  var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
  if (!headings.length || !links.length) return;

  var linkById = links.reduce(function (map, link) {
    var id = decodeURIComponent(link.getAttribute('href').slice(1));
    map[id] = link;
    return map;
  }, {});

  var activeId = '';
  var ticking = false;

  function setActive(id) {
    if (id === activeId) return;
    activeId = id;

    links.forEach(function (link) {
      link.classList.remove('is-active');
      link.removeAttribute('aria-current');
    });

    var activeLink = linkById[id];
    if (activeLink) {
      activeLink.classList.add('is-active');
      activeLink.setAttribute('aria-current', 'true');
    }
  }

  function updateActiveSection() {
    ticking = false;

    var currentId = headings[0].id;
    var marker = window.scrollY + 160;

    headings.forEach(function (heading) {
      if (heading.offsetTop <= marker) {
        currentId = heading.id;
      }
    });

    setActive(currentId);
  }

  function requestUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(updateActiveSection);
  }

  links.forEach(function (link) {
    link.addEventListener('click', function () {
      var id = decodeURIComponent(link.getAttribute('href').slice(1));
      setActive(id);
    });
  });

  updateActiveSection();
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);
})();
