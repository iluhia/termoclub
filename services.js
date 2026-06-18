document.addEventListener("DOMContentLoaded", () => {
  const servicesGrid = document.getElementById("services-grid");
  const detailsModal = document.getElementById("details-modal");
  const detailsModalBody = document.getElementById("details-modal-body");
  const detailsModalCloseBtn = document.getElementById(
    "details-modal-close-btn",
  );

  let currentUser = null;

  async function loadServices() {
    if (!servicesGrid) return;
    servicesGrid.innerHTML = '<div class="loader"></div>';

    let servicesData, servicesError;

    servicesData = window.appCache?.get("services");
    if (servicesData) {
      servicesError = null;
    } else {
      const { data, error } = await _supabase
        .from("services")
        .select(
          "id, name, description, image_url, category, duration_minutes, price",
        )
        .order("id");
      servicesData = data;
      servicesError = error;
      if (data) window.appCache?.set("services", data);
    }

    if (servicesError) {
      servicesGrid.innerHTML = `<p class="error-message">Не удалось загрузить услуги.</p>`;
      console.error("Ошибка загрузки услуг:", servicesError);
      return;
    }

    servicesGrid.innerHTML = "";
    servicesData.forEach((service) => {
      const card = document.createElement("div");
      card.className = "dynamic-service-card animate-on-scroll";
      card.innerHTML = `
        <div class="dynamic-service-image">
          <img src="${service.image_url || "./img/placeholder.jpg"}" alt="${service.name}">
        </div>
        <div class="dynamic-service-content">
          <span class="service-category">${service.category}</span>
          <h3 class="dynamic-service-title">${service.name}</h3>
          <p class="dynamic-service-description">${(service.description || "").substring(0, 100) + "..."}</p>
          <div class="service-meta">
            <span class="service-meta-item">${service.duration_minutes} мин.</span>
            <span class="service-meta-item">${service.price} ₽</span>
          </div>
          <button class="btn-primary btn-full" data-service-id="${service.id}">Подробнее</button>
        </div>
      `;
      servicesGrid.appendChild(card);
      card
        .querySelector("button")
        .addEventListener("click", () => openDetailsModal(service.id));
    });

    if (typeof observeNewElements === "function") {
      observeNewElements(".animate-on-scroll");
    }
  }

  async function openDetailsModal(serviceId) {
    detailsModalBody.innerHTML = '<div class="loader"></div>';
    detailsModal.classList.add("visible");

    const { data: service, error } = await _supabase
      .from("services")
      .select(`*, specialists (*, specialist_services!inner())`)
      .eq("id", serviceId)
      .single();

    if (error) {
      detailsModalBody.innerHTML = `<p class="error-message">Не удалось загрузить детали услуги.</p>`;
      return;
    }

    let bookingHtml = "";
    if (currentUser) {
      const specialistsOptions = service.specialists
        .map((spec) => `<option value="${spec.id}">${spec.full_name}</option>`)
        .join("");
      bookingHtml = `
        <div class="booking-form">
          <h3 class="details-modal-subtitle">Онлайн-запись</h3>
          <form id="booking-form">
            <div class="form-group">
              <label for="specialist-select">Выберите специалиста</label>
              <select id="specialist-select" name="specialist" required>
                <option value="" disabled selected>-- Специалисты --</option>
                ${specialistsOptions}
              </select>
            </div>
            <div class="form-group">
              <label for="booking-date">Выберите дату</label>
              <input type="date" id="booking-date" name="date" required disabled>
            </div>
            <div class="form-group">
              <label>Выберите время</label>
              <div id="time-slots-container" class="time-slots-container">
                <small>Сначала выберите специалиста и дату</small>
              </div>
            </div>
            <button type="submit" class="btn-primary btn-full" disabled>Записаться</button>
          </form>
        </div>
      `;
    } else {
      bookingHtml = `
        <div class="booking-auth-message">
          <h3>Хотите записаться?</h3>
          <p>Пожалуйста, <a href="login.html">войдите</a> или <a href="register.html">зарегистрируйтесь</a>, чтобы продолжить.</p>
        </div>
      `;
    }

    detailsModalBody.innerHTML = `
      <img src="${service.image_url}" alt="${service.name}" class="details-modal-image">
      <div class="details-modal-body-content">
          <h2 class="details-modal-title">${service.name}</h2>
          <div class="details-modal-meta">
              <div class="details-modal-meta-item"><strong>${service.duration_minutes} мин.</strong></div>
              <div class="details-modal-meta-item"><strong>${service.price} ₽</strong></div>
          </div>
          <p class="details-modal-description">${service.description}</p>
        ${bookingHtml}
      </div>
    `;

    if (currentUser) {
      setupBookingForm(service.id);
    }
  }

  function setupBookingForm(serviceId) {
    const form = document.getElementById("booking-form");
    const specialistSelect = document.getElementById("specialist-select");
    const dateInput = document.getElementById("booking-date");
    const timeSlotsContainer = document.getElementById("time-slots-container");
    const submitBtn = form.querySelector("button[type='submit']");

    dateInput.min = new Date().toISOString().split("T")[0];
    dateInput.max = "2026-12-31";

    specialistSelect.addEventListener("change", () => {
      dateInput.disabled = false;
      dateInput.value = "";
      timeSlotsContainer.innerHTML = "<small>Выберите дату</small>";
      submitBtn.disabled = true;
    });

    dateInput.addEventListener("change", async () => {
      const specialistId = specialistSelect.value;
      const date = dateInput.value;
      if (!specialistId || !date) return;

      timeSlotsContainer.innerHTML = '<div class="loader loader-small"></div>';
      submitBtn.disabled = true;

      const workingHours = [
        "10:00",
        "11:00",
        "12:00",
        "14:00",
        "15:00",
        "16:00",
        "17:00",
        "18:00",
      ];

      const dayStart = new Date(`${date}T00:00:00.000Z`).toISOString();
      const dayEnd = new Date(`${date}T23:59:59.999Z`).toISOString();

      const { data: existingAppointments, error } = await _supabase
        .from("appointments")
        .select("appointment_time")
        .eq("specialist_id", specialistId)
        .gte("appointment_time", dayStart)
        .lt("appointment_time", dayEnd);

      if (error) {
        timeSlotsContainer.innerHTML =
          '<small class="error-message">Ошибка загрузки времени</small>';
        return;
      }

      const bookedTimes = existingAppointments.map((app) =>
        new Date(app.appointment_time).toLocaleTimeString("ru-RU", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "UTC",
        }),
      );
      const availableSlots = workingHours.filter(
        (slot) => !bookedTimes.includes(slot),
      );

      if (availableSlots.length === 0) {
        timeSlotsContainer.innerHTML =
          "<small>На эту дату нет свободного времени</small>";
        return;
      }

      timeSlotsContainer.innerHTML = "";
      availableSlots.forEach((slot) => {
        const slotId = `time-${slot.replace(":", "")}`;
        timeSlotsContainer.innerHTML += `
          <div class="time-slot">
            <input type="radio" id="${slotId}" name="time" value="${slot}">
            <label for="${slotId}"><span>${slot}</span></label>
          </div>
        `;
      });

      timeSlotsContainer
        .querySelectorAll('input[name="time"]')
        .forEach((radio) => {
          radio.addEventListener("change", () => {
            submitBtn.disabled = false;
          });
        });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      submitBtn.disabled = true;
      submitBtn.textContent = "Записываем...";

      const specialistId = specialistSelect.value;
      const date = dateInput.value;
      const time = form.querySelector('input[name="time"]:checked').value;
      const appointmentTime = new Date(`${date}T${time}:00`).toISOString();

      const { error } = await _supabase.from("appointments").insert({
        user_id: currentUser.id,
        service_id: serviceId,
        specialist_id: specialistId,
        appointment_time: appointmentTime,
        status: "Confirmed",
      });

      if (error) {
        alert(`Ошибка записи: ${error.message}`);
        submitBtn.disabled = false;
        submitBtn.textContent = "Записаться";
      } else {
        window.appCache?.remove(`user_appointments_${currentUser.id}`);

        detailsModalBody.innerHTML = `
          <div class="booking-success">
            <h2>Вы успешно записаны!</h2>
            <p>Детали вашего визита доступны в личном кабинете. Там же вы сможете оплатить услугу.</p>
            <a href="profile.html" class="btn-primary">Перейти в профиль</a>
          </div>
        `;
      }
    });
  }

  detailsModalCloseBtn.addEventListener("click", () =>
    detailsModal.classList.remove("visible"),
  );
  detailsModal.addEventListener("click", (e) => {
    if (e.target === detailsModal) {
      detailsModal.classList.remove("visible");
    }
  });

  async function init() {
    const {
      data: { session },
    } = await _supabase.auth.getSession();
    currentUser = session?.user;
    loadServices();
  }

  init();
});
