/**
 * About Section — Scroll-triggered animations via IntersectionObserver
 * Adds .about--visible to section and .is-on to .Ttl when visible
 */
(function () {
  var section = document.querySelector('#about');
  if (!section) return;

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          section.classList.add('about--visible');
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
