document.addEventListener("DOMContentLoaded", () => {
  const modal = document.getElementById("details-modal");
  const closeModalBtn = document.getElementById("details-modal-close-btn");

  function showModal() {
    modal.classList.add("visible");
  }

  function hideModal() {
    modal.classList.remove("visible");
  }

  if (modal) {
    closeModalBtn.addEventListener("click", hideModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        hideModal();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("visible"))
        hideModal();
    });
  }

  loadSpecialists();
});

async function loadSpecialists() {
  const specialistsGrid = document.getElementById("specialists-grid");
  if (!specialistsGrid) return;

  let specialistsData, specialistsError;

  specialistsData = window.appCache?.get("specialists");
  if (specialistsData) {
    specialistsError = null;
  } else {
    const { data, error } = await _supabase
      .from("specialists")
      .select(
        "id, full_name, photo_url, specialization_title, experience_years, bio",
      )
      .order("id", { ascending: true });
    specialistsData = data;
    specialistsError = error;
    if (data) window.appCache?.set("specialists", data);
  }

  if (specialistsError) {
    specialistsGrid.innerHTML =
      '<p class="error-message">Не удалось загрузить список специалистов. Попробуйте позже.</p>';
    console.error("Error loading specialists:", specialistsError);
    return;
  }

  specialistsGrid.innerHTML = "";

  specialistsData.forEach((specialist) => {
    const card = document.createElement("div");
    card.classList.add("dynamic-specialist-card", "animate-on-scroll");
    card.style.cursor = "pointer";
    card.innerHTML = `
      <div class="specialist-photo">
        <img src="${specialist.photo_url}" alt="${specialist.full_name}" loading="lazy">
      </div>
      <div class="specialist-content">
        <h3 class="specialist-name">${specialist.full_name}</h3>
        <p class="specialist-title">${specialist.specialization_title}</p>
        <div class="specialist-meta">
          <span>Опыт: ${specialist.experience_years} лет</span>
        </div>
        <p class="specialist-bio">${specialist.bio}</p>
        <button class="btn-primary btn-sm btn-full">Подробнее</button>
      </div>
    `;

    card.addEventListener("click", () => {
      const modalBody = document.getElementById("details-modal-body");
      modalBody.innerHTML = `
        <div class="details-modal-grid">
          <div class="details-modal-image-container">
            <img src="${specialist.photo_url}" alt="${specialist.full_name}" class="details-modal-image-new">
          </div>
          <div class="details-modal-info-container">
            <h2 class="details-modal-title">${specialist.full_name}</h2>
            <p class="details-modal-subtitle">${specialist.specialization_title}</p>
            <div class="details-modal-meta">
              <div class="details-modal-meta-item">
                <strong>${specialist.experience_years} лет</strong>
                <span>опыта</span>
              </div>
            </div>
            <p class="details-modal-description">${specialist.bio}</p>
            <button class="btn-primary" onclick="window.location.href='services.html'">Выбрать услугу и записаться</button>
          </div>
        </div>
      `;
      document.getElementById("details-modal").classList.add("visible");
    });

    specialistsGrid.appendChild(card);
  });

  if (typeof observeNewElements === "function") {
    observeNewElements(".dynamic-specialist-card.animate-on-scroll");
  }
}
