/**
 * Articles Section — Scroll-triggered animations via IntersectionObserver
 * Adds .articles--visible to section and .is-on to .Ttl when visible
 */
(function () {
  var section = document.querySelector('#articles');
  if (!section) return;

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
})();
