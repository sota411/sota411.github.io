/**
 * Articles Section — Scroll-triggered animations via IntersectionObserver
 * Adds .articles--visible to section and .is-on to .Ttl when visible
 */
(function () {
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
