/**
 * Internship Section — Scroll-triggered animations via IntersectionObserver
 * Adds .internship--visible to section and .is-on to .Ttl when visible
 */
(function () {
  var section = document.querySelector('#internship');
  if (!section) return;

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          section.classList.add('internship--visible');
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
