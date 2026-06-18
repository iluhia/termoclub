document.addEventListener("DOMContentLoaded", () => {
  let currentUser = null;

  const contactForm = document.getElementById("contact-form");
  const errorDiv = document.getElementById("contact-error");
  const successDiv = document.getElementById("contact-success");

  async function init() {
    const {
      data: { session },
    } = await _supabase.auth.getSession();
    currentUser = session?.user;

    if (contactForm) {
      if (currentUser) {
        // Пользователь авторизован, заполняем поля и показываем форму
        contactForm.style.display = "block";
        const nameInput = contactForm.querySelector('input[name="name"]');
        const emailInput = contactForm.querySelector('input[name="email"]');
        if (nameInput)
          nameInput.value = currentUser.user_metadata.full_name || "";
        if (emailInput) emailInput.value = currentUser.email || "";
      } else {
        // Пользователь не авторизован, скрываем форму и показываем сообщение
        contactForm.style.display = "none";
        const authMessage = document.createElement("div");
        authMessage.className = "booking-auth-message"; // Используем существующий стиль
        authMessage.innerHTML = `
          <h3>Хотите задать вопрос?</h3>
          <p>Пожалуйста, <a href="login.html">войдите</a> или <a href="register.html">зарегистрируйтесь</a>, чтобы отправить сообщение.</p>
        `;
        contactForm.parentElement.appendChild(authMessage);
      }
    }

    ymaps.ready(initMap);
  }

  if (contactForm) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      errorDiv.style.visibility = "hidden";
      successDiv.style.visibility = "hidden";

      const form = e.target;
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalBtnText = submitBtn.textContent;

      const formData = new FormData(form);
      const name = formData.get("name");
      const email = formData.get("email");
      const message = formData.get("message");

      if (!name || !email || !message) {
        errorDiv.textContent = "Пожалуйста, заполните все обязательные поля.";
        errorDiv.style.visibility = "visible";
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Отправка...";

      const { error } = await _supabase.from("contact_messages").insert([
        {
          name: name,
          email: email,
          message: message,
        },
      ]);

      if (error) {
        errorDiv.textContent = `Ошибка отправки: ${error.message}`;
        errorDiv.style.visibility = "visible";
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      } else {
        successDiv.style.visibility = "visible";
        form.reset();
        submitBtn.textContent = "Отправлено!";
        setTimeout(() => {
          successDiv.style.visibility = "hidden";
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        }, 15000);
      }
    });
  }

  init();
});

function initMap() {
  if (window.myMap) {
    window.myMap.destroy();
  }
  const coords = [55.7075, 52.3445];

  const myMap = new ymaps.Map("yandex-map", {
    center: coords,
    zoom: 16,
    controls: ["zoomControl", "fullscreenControl"],
  });

  window.myMap = myMap;

  const myPlacemark = new ymaps.Placemark(
    coords,
    {
      hintContent: "ТермоКлуб",
      balloonContent:
        "<strong>ТермоКлуб</strong><br>г. Набережные Челны, пр. Мусы Джалиля, 15",
    },
    {
      iconLayout: "default#image",
      iconImageHref: "https://img.icons8.com/color/48/000000/spa-flower.png",
      iconImageSize: [48, 48],
      iconImageOffset: [-24, -48],
    },
  );

  myMap.geoObjects.add(myPlacemark);

  myMap.controls
    .get("fullscreenControl")
    .events.add("fullscreenexit", function () {
      initMap();
    });
}
