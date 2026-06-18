let observer;

function setupObserver() {
  if (!("IntersectionObserver" in window)) return;

  observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 },
  );
}

function observeNewElements(selector) {
  const elements = document.querySelectorAll(selector);
  if (!observer) {
    elements.forEach((el) => el.classList.add("is-visible"));
    return;
  }
  elements.forEach((el) => observer.observe(el));
}

document.addEventListener("DOMContentLoaded", () => {
  setupObserver();
  observeNewElements(".animate-on-scroll");
});
