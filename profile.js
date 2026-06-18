document.addEventListener("DOMContentLoaded", () => {
  const profileForm = document.getElementById("profile-form");
  const emailInput = document.getElementById("profile-email");
  const nameInput = document.getElementById("profile-name");
  const phoneInput = document.getElementById("profile-phone");
  const errorDiv = document.getElementById("profile-error");
  const successDiv = document.getElementById("profile-success");

  const passwordForm = document.getElementById("password-form");
  const newPasswordInput = document.getElementById("new-password");
  const confirmPasswordInput = document.getElementById("confirm-password");
  const passwordErrorDiv = document.getElementById("password-error");
  const passwordSuccessDiv = document.getElementById("password-success");

  const sidebarButtons = document.querySelectorAll(".profile-sidebar-btn");
  const tabContents = document.querySelectorAll(".profile-tab-content");

  const cancelModal = document.getElementById("cancel-confirm-modal");
  const cancelModalCloseBtn = document.getElementById("cancel-modal-close-btn");
  const cancelModalBackBtn = document.getElementById("cancel-modal-back-btn");
  const cancelModalConfirmBtn = document.getElementById(
    "cancel-modal-confirm-btn",
  );

  let currentUser = null;
  let historyPage = 0;
  const HISTORY_PER_PAGE = 5;

  if (profileForm) {
    profileForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      errorDiv.style.visibility = "hidden";
      successDiv.style.visibility = "hidden";

      const newName = nameInput.value.trim();
      const newPhoneRaw = phoneInput.value.replace(/\D/g, "");

      const updateData = {};
      // Добавляем в объект для обновления только если поле не пустое
      if (newName) {
        updateData.full_name = newName;
      }
      if (newPhoneRaw) {
        updateData.phone = newPhoneRaw;
      }

      if (Object.keys(updateData).length === 0) {
        errorDiv.textContent =
          "Нет данных для обновления. Заполните хотя бы одно поле.";
        errorDiv.style.visibility = "visible";
        return;
      }

      // Обновляем метаданные в auth.users
      // Мы помещаем ВСЕ обновляемые данные в поле 'data',
      // чтобы не вызывать логику подтверждения телефона по SMS,
      // которая не настроена в проекте.
      const { data: authData, error: authError } =
        await _supabase.auth.updateUser({ data: updateData });

      if (authError) {
        errorDiv.textContent = `Ошибка обновления: ${authError.message}`;
        errorDiv.style.visibility = "visible";
        return;
      }

      // Обновляем таблицу profiles
      const { error: profileError } = await _supabase
        .from("profiles")
        .update(updateData)
        .eq("id", currentUser.id);

      if (profileError) {
        errorDiv.textContent = `Ошибка обновления профиля: ${profileError.message}`;
        errorDiv.style.visibility = "visible";
      } else {
        // Успех! Обновляем локальные данные пользователя, чтобы они были актуальны.
        currentUser = authData.user;
        window.appCache?.remove(`is_admin_${currentUser.id}`); // Очищаем кэш роли на всякий случай

        successDiv.style.visibility = "visible";

        // Обновляем приветствие в шапке
        const userGreeting = document.getElementById("user-greeting");
        if (userGreeting) {
          userGreeting.textContent = `Привет, ${currentUser.user_metadata.full_name || currentUser.email}!`;
        }

        populateFormFields(); // Перезаполняем поля формы актуальными данными

        setTimeout(() => {
          successDiv.style.visibility = "hidden";
        }, 3000);
      }
    });
  }

  if (passwordForm) {
    passwordForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      passwordErrorDiv.style.visibility = "hidden";
      passwordSuccessDiv.style.visibility = "hidden";

      const newPassword = newPasswordInput.value;
      const confirmPassword = confirmPasswordInput.value;

      if (newPassword.length < 6) {
        passwordErrorDiv.textContent =
          "Пароль должен быть не менее 6 символов.";
        passwordErrorDiv.style.visibility = "visible";
        return;
      }

      if (newPassword !== confirmPassword) {
        passwordErrorDiv.textContent = "Пароли не совпадают.";
        passwordErrorDiv.style.visibility = "visible";
        return;
      }

      const { error } = await _supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        passwordErrorDiv.textContent = `Ошибка: ${error.message}`;
        passwordErrorDiv.style.visibility = "visible";
      } else {
        passwordSuccessDiv.style.visibility = "visible";
        passwordForm.reset();
        setTimeout(() => {
          passwordSuccessDiv.style.visibility = "hidden";
        }, 3000);
      }
    });
  }

  sidebarButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const tabId = button.dataset.tab;

      sidebarButtons.forEach((btn) => btn.classList.remove("active"));
      button.classList.add("active");

      tabContents.forEach((content) => {
        content.classList.remove("active");
        if (content.id === `tab-${tabId}`) {
          content.classList.add("active");
        }
      });
    });
  });

  if (cancelModal) {
    cancelModalCloseBtn.addEventListener("click", () =>
      cancelModal.classList.remove("visible"),
    );
    cancelModalBackBtn.addEventListener("click", () =>
      cancelModal.classList.remove("visible"),
    );
    cancelModal.addEventListener("click", (event) => {
      if (event.target === cancelModal) {
        cancelModal.classList.remove("visible");
      }
    });
    cancelModalConfirmBtn.addEventListener("click", handleCancelAppointment);
  }

  // Маска для телефона
  if (phoneInput) {
    phoneInput.addEventListener("input", (e) => {
      let value = e.target.value.replace(/\D/g, "");

      if (value.length > 0) {
        if (value.startsWith("8")) {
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
    // Триггерим событие input, чтобы отформатировать номер при загрузке
    setTimeout(() => {
      phoneInput.dispatchEvent(new Event("input"));
    }, 100);
  }

  async function loadAppointments(userId) {
    const appointmentsList = document.getElementById("appointments-list");
    const appointmentsActions = document.getElementById("appointments-actions");
    if (!appointmentsList) return;

    appointmentsList.innerHTML = '<div class="loader"></div>';

    let data, error;
    const cacheKey = `user_appointments_${userId}`;
    const cachedData = window.appCache?.get(cacheKey);

    if (cachedData) {
      data = cachedData;
    } else {
      ({ data, error } = await _supabase
        .from("appointments")
        .select(
          `
        id,
        appointment_time,
        status,
        services ( name, image_url ),
        specialists ( full_name ),
        service_id
      `,
        )
        .eq("user_id", userId)
        .eq("status", "Confirmed")
        .order("appointment_time", { ascending: false }));
      if (data) window.appCache?.set(cacheKey, data);
    }

    if (error) {
      console.error("Ошибка загрузки записей:", error);
      appointmentsList.innerHTML = `<p class="error-message">Не удалось загрузить ваши записи.</p>`;
      return;
    }

    appointmentsActions.innerHTML = "";
    if (data.length === 0) {
      appointmentsList.innerHTML = `
        <div class="no-appointments-message animate-on-scroll">
          <h3>У вас пока нет предстоящих записей</h3>
          <p>Самое время выбрать услугу и записаться на сеанс релакса!</p>
          <a href="services.html" class="btn-primary">Выбрать услугу</a>
        </div>
      `;
      return;
    }

    if (data.length > 1) {
      const appointmentIds = data.map((app) => app.id).join(",");
      const payAllBtn = document.createElement("a");
      payAllBtn.href = `payment.html?appointment_ids=${appointmentIds}`;
      payAllBtn.className = "btn-primary";
      payAllBtn.textContent = "Оплатить все";
      appointmentsActions.style.display = "flex";
      appointmentsActions.style.justifyContent = "flex-end";
      appointmentsActions.appendChild(payAllBtn);
    }

    appointmentsList.innerHTML = "";
    data.forEach((app) => {
      const card = document.createElement("div");
      card.id = `appointment-${app.id}`;
      card.className = "appointment-card animate-on-scroll";

      const date = new Date(app.appointment_time);
      const formattedDate = date.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      const formattedTime = date.toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
      });

      card.innerHTML = `
        <img src="${app.services.image_url || "./img/placeholder.jpg"}" alt="${app.services.name}" class="appointment-card-image">
        <div class="appointment-card-body">
          <div>
            <h3 class="appointment-card-title">${app.services.name}</h3>
            <p class="appointment-card-specialist">Специалист: ${app.specialists.full_name}</p>
            <p class="appointment-card-datetime">Дата и время: <strong>${formattedDate}, ${formattedTime}</strong></p>
          </div>
          <div class="appointment-card-actions">
            <span class="status-badge status-${app.status.toLowerCase()}">${app.status === "Confirmed" ? "Подтверждена" : "Отменена"}</span>
            ${app.status === "Confirmed" ? `<a href="payment.html?appointment_id=${app.id}&service_id=${app.service_id}" class="btn-primary btn-xs">Оплатить</a>` : ""}
            ${
              app.status === "Confirmed" &&
              new Date(app.appointment_time) > new Date()
                ? `<button class="btn-cancel" data-appointment-id="${app.id}">Отменить</button>`
                : ""
            }
          </div>
        </div>
      `;
      appointmentsList.appendChild(card);
    });

    if (typeof observeNewElements === "function") {
      observeNewElements(".appointment-card.animate-on-scroll");
    }
  }

  async function handleCancelAppointment() {
    const appointmentId = cancelModalConfirmBtn.dataset.appointmentId;
    if (!appointmentId) return;

    cancelModalConfirmBtn.disabled = true;
    cancelModalConfirmBtn.textContent = "Отменяем...";

    try {
      const { error } = await _supabase
        .from("appointments")
        .update({ status: "Canceled" })
        .eq("id", appointmentId);

      if (error) {
        throw new Error(error.message);
      }

      window.appCache?.remove(`user_appointments_${currentUser.id}`);
      window.appCache?.remove(`user_history_${currentUser.id}_page_0`);
      init();
    } catch (e) {
      console.error("Полная ошибка отмены:", e);
      alert(
        `Ошибка отмены записи. Возможно, у вас нет прав на это действие или возникла проблема с сетью. Подробности: ${e.message}`,
      );
    } finally {
      cancelModal.classList.remove("visible");
      cancelModalConfirmBtn.disabled = false;
      cancelModalConfirmBtn.textContent = "Да, отменить";
    }
  }

  function setupCancelButtonListener() {
    const appointmentsList = document.getElementById("appointments-list");
    if (appointmentsList) {
      appointmentsList.addEventListener("click", function (event) {
        if (event.target && event.target.matches(".btn-cancel")) {
          const appointmentId = event.target.dataset.appointmentId;
          cancelModalConfirmBtn.dataset.appointmentId = appointmentId;
          cancelModal.classList.add("visible");
        }
      });
    }
  }

  async function loadHistory(userId, isInitial = false) {
    const historyList = document.getElementById("history-list");
    const loadMoreBtn = document.getElementById("load-more-history");
    if (!historyList) return;

    if (isInitial) {
      historyPage = 0;
      historyList.innerHTML = '<div class="loader"></div>';
    }

    if (loadMoreBtn) {
      loadMoreBtn.disabled = true;
      loadMoreBtn.textContent = "Загрузка...";
    }

    const from = historyPage * HISTORY_PER_PAGE;
    const to = from + HISTORY_PER_PAGE - 1;

    let data, error;
    const cacheKey = `user_history_${userId}_page_${historyPage}`;
    const cachedData = isInitial ? window.appCache?.get(cacheKey) : null;

    if (cachedData) {
      data = cachedData;
    } else {
      ({ data, error } = await _supabase
        .from("appointments")
        .select(
          `
        id,
        appointment_time,
        status,
        services (
          name,
          image_url
        ),
        specialists (
          full_name
        )
      `,
        )
        .eq("user_id", userId)
        .in("status", ["Completed", "Canceled"])
        .order("appointment_time", { ascending: false })
        .range(from, to));
      if (data && isInitial) window.appCache?.set(cacheKey, data);
    }

    if (error) {
      console.error("Ошибка загрузки истории:", error);
      historyList.innerHTML = `<p class="error-message">Не удалось загрузить историю визитов.</p>`;
      return;
    }

    if (isInitial) {
      historyList.innerHTML = "";
    }

    if (isInitial && data.length === 0) {
      historyList.innerHTML = `
        <div class="no-appointments-message">
          <h3>Ваша история посещений пока пуста</h3>
          <p>После вашего первого визита, он появится здесь.</p>
        </div>
      `;
      return;
    }

    data.forEach((app) => {
      const card = document.createElement("div");
      card.id = `history-appointment-${app.id}`;
      card.className = "appointment-card history-card animate-on-scroll";

      const date = new Date(app.appointment_time);
      const formattedDate = date.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      const formattedTime = date.toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
      });

      card.innerHTML = `
        <img src="${app.services.image_url || "./img/placeholder.jpg"}" alt="${app.services.name}" class="appointment-card-image">
        <div class="appointment-card-body">
          <div>
            <h3 class="appointment-card-title">${app.services.name}</h3>
            <p class="appointment-card-specialist">Специалист: ${app.specialists.full_name}</p>
            <p class="appointment-card-datetime">Дата и время: <strong>${formattedDate}, ${formattedTime}</strong></p>
          </div>
          <div class="appointment-card-actions">
            <span class="status-badge status-${app.status.toLowerCase()}">
              ${app.status === "Completed" ? "Завершен" : ""}
              ${app.status === "Canceled" ? "Отменен" : ""}
              ${app.status === "Confirmed" ? "Прошедшая" : ""}
            </span>
            <a href="reviews.html" class="btn-secondary btn-xs">Оставить отзыв</a>
          </div>
        </div>
      `;
      historyList.appendChild(card);
    });

    if (loadMoreBtn) {
      if (data.length < HISTORY_PER_PAGE) {
        loadMoreBtn.style.display = "none";
      } else {
        loadMoreBtn.style.display = "block";
        loadMoreBtn.disabled = false;
        loadMoreBtn.textContent = "Загрузить ещё";
        if (!loadMoreBtn.onclick) {
          loadMoreBtn.onclick = () => loadHistory(currentUser.id);
        }
      }
    }
    historyPage++;

    if (typeof observeNewElements === "function") {
      observeNewElements(".history-card.animate-on-scroll");
    }
  }

  async function init() {
    const {
      data: { session },
    } = await _supabase.auth.getSession();
    if (!session) {
      window.location.href = "login.html";
      return;
    }
    currentUser = session.user;

    populateFormFields();
    loadAppointments(currentUser.id);
    loadHistory(currentUser.id, true);
    setupCancelButtonListener();
  }

  function populateFormFields() {
    if (!currentUser) return;
    if (emailInput) emailInput.value = currentUser.email;
    if (nameInput) nameInput.value = currentUser.user_metadata.full_name || "";
    if (phoneInput) phoneInput.value = currentUser.user_metadata.phone || "";
    // Триггерим событие input, чтобы отформатировать номер при загрузке
    phoneInput?.dispatchEvent(new Event("input"));
  }
  init();
});
