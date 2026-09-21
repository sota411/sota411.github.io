// Copy code and highlight the current article section while reading.
(function () {
  document.querySelectorAll('.code-copy').forEach(function (button) {
    var code = button.closest('.code-block').querySelector('pre code');
    button.hidden = false;
    button.addEventListener('click', async function () {
      button.disabled = true;
      button.textContent = 'コピー中…';
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = 'コピー済み';
        button.title = 'コードをクリップボードにコピーしました';
      } catch (error) {
        button.textContent = 'コピー失敗';
        button.title = 'もう一度押すか、コードを選択してコピーしてください';
        console.error('コードのコピーに失敗しました', error);
      } finally {
        button.disabled = false;
      }
    });
  });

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
      if (heading.getBoundingClientRect().top + window.scrollY <= marker) {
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
