function navigateTo(pageName) {
  window.location.hash = pageName;
  const pages = document.querySelectorAll(".page");
  pages.forEach((page) => {
    page.classList.remove("active");
  });

  const targetPage = document.getElementById("page-" + pageName);
  if (targetPage) {
    targetPage.classList.add("active");
  }

  const navLinks = document.querySelectorAll(".nav-link, .nav-link-mobile");
  navLinks.forEach((link) => {
    link.classList.remove("active");
    if (link.getAttribute("data-page") === pageName) {
      link.classList.add("active");
    }
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function scrollToContacts() {
  navigateTo("contacts");

  setTimeout(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, 100);
}

function smoothScrollTo(elementId) {
  const element = document.getElementById(elementId);
  if (element) {
    element.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function openRoute() {
  const address = "г. Набережные Челны, проспект Мусы Джалиля, 15";
  const encodedAddress = encodeURIComponent(address);
  const url = `https://yandex.ru/maps/?rtext=~${encodedAddress}`;
  window.open(url, "_blank");
}

function initMap() {
  const coords = [55.753994, 37.622093];

  const myMap = new ymaps.Map("yandex-map", {
    center: coords,
    zoom: 16,
    controls: ["zoomControl", "fullscreenControl"],
  });

  const myPlacemark = new ymaps.Placemark(
    coords,
    {
      hintContent: "ТермоКлуб",
      balloonContent:
        "<strong>ТермоКлуб</strong><br>г. Москва, ул. Примерная, д. 123",
    },
    {
      iconLayout: "default#image",
      iconImageHref: "https://img.icons8.com/color/48/000000/spa-flower.png",
      iconImageSize: [48, 48],
      iconImageOffset: [-24, -48],
    },
  );

  myMap.geoObjects.add(myPlacemark);
}

let formSubmitted = false;
let lastScroll = 0;
const header = document.querySelector(".header");

document.addEventListener("DOMContentLoaded", function () {
  const hash = window.location.hash.substring(1);
  if (hash && document.getElementById("page-" + hash)) {
    navigateTo(hash);
  } else {
    navigateTo("home");
  }

  ymaps.ready(initMap);

  const contactForm = document.getElementById("contactForm");

  if (contactForm) {
    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();

      if (formSubmitted) {
        alert("Пожалуйста, подождите перед отправкой новой заявки.");
        return false;
      }

      formSubmitted = true;
      setTimeout(() => {
        formSubmitted = false;
      }, 5000);

      const formData = {
        name: document.getElementById("name").value,
        phone: document.getElementById("phone").value,
        email: document.getElementById("email").value,
        message: document.getElementById("message").value,
      };
      showModal();
      contactForm.reset();
      console.log("Данные формы:", formData);
    });
  }

  const observerOptions = {
    threshold: 0.1,
    rootMargin: "0px 0px -50px 0px",
  };

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = "1";
        entry.target.style.transform = "translateY(0)";
      }
    });
  }, observerOptions);

  const cards = document.querySelectorAll(
    ".service-card, .pricing-card, .service-detail-card",
  );
  cards.forEach((card) => {
    card.style.opacity = "0";
    card.style.transform = "translateY(20px)";
    card.style.transition = "opacity 0.6s ease, transform 0.6s ease";
    observer.observe(card);
  });

  const phoneInput = document.getElementById("phone");
  phoneInput.addEventListener("input", function (e) {
    let value = e.target.value.replace(/\D/g, "");

    if (value.length > 0) {
      if (value[0] === "8" || value[0] === "7") {
        value = "7" + value.substring(1);
      }

      let formatted = "+7";
      if (value.length > 1) {
        formatted += " (" + value.substring(1, 4);
      }
      if (value.length >= 5) {
        formatted += ") " + value.substring(4, 7);
      }
      if (value.length >= 8) {
        formatted += "-" + value.substring(7, 9);
      }
      if (value.length >= 10) {
        formatted += "-" + value.substring(9, 11);
      }

      e.target.value = formatted.substring(0, 18);
    }
  });

  const faqItems = document.querySelectorAll(".faq-item");
  faqItems.forEach((item) => {
    const question = item.querySelector(".faq-question");
    question.addEventListener("click", () => {
      item.classList.toggle("open");
    });
  });
});

document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    if (modal && modal.classList.contains("visible")) {
      hideModal();
    }
  }
});

window.addEventListener("scroll", function () {
  const currentScroll = window.pageYOffset;

  if (currentScroll > 100) {
    header.style.boxShadow = "0 4px 6px -1px rgba(0, 0, 0, 0.3)";
  } else {
    header.style.boxShadow = "none";
  }
  lastScroll = currentScroll;
});

if ("loading" in HTMLImageElement.prototype) {
  const images = document.querySelectorAll("img");
  images.forEach((img) => {
    img.loading = "lazy";
  });
}

console.log(
  "%cТермоКлуб",
  "color: #d4a574; font-size: 24px; font-weight: bold;",
);
console.log(
  "%cСайт работает на чистом HTML, CSS и JavaScript",
  "color: #a3a3a3; font-size: 14px;",
);
