document.addEventListener("DOMContentLoaded", () => {
  const AdminPanel = {
    // --- STATE ---
    user: null,
    activeTab: "all-appointments",

    // --- DOM ELEMENTS ---
    elements: {
      appointmentsTbody: document.getElementById("all-appointments-tbody"),
      reviewsTbody: document.getElementById("reviews-tbody"),
      sidebarButtons: document.querySelectorAll(".admin-sidebar-btn"),
      tabContents: document.querySelectorAll(".admin-tab-content"),
      adminContent: document.querySelector(".admin-content"),
    },

    // --- INITIALIZATION ---
    async init() {
      this.user = await this.checkAdminAccess();
      if (!this.user) return;

      this.setupEventListeners();
      this.activateTab(this.activeTab);
    },

    // --- AUTH & ACCESS ---
    async checkAdminAccess() {
      const {
        data: { session },
      } = await _supabase.auth.getSession();
      if (!session) {
        window.location.replace("index.html");
        return null;
      }

      const user = session.user;
      const adminCacheKey = `is_admin_${user.id}`;

      if (window.appCache?.get(adminCacheKey)) {
        return user;
      }

      const { data: profile, error } = await _supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (error || !profile || profile.role !== "admin") {
        window.location.replace("index.html");
        return null;
      }

      window.appCache?.set(adminCacheKey, true);
      return user;
    },

    // --- EVENT HANDLING ---
    setupEventListeners() {
      this.elements.sidebarButtons.forEach((button) => {
        button.addEventListener("click", () => this.handleTabClick(button));
      });

      this.elements.adminContent.addEventListener("click", (event) => {
        const deleteButton = event.target.closest(
          ".btn-danger[data-review-id]",
        );
        if (deleteButton) {
          this.handleDeleteReview(deleteButton.dataset.reviewId);
        }

        const refreshButton = event.target.closest("[data-refresh]");
        if (refreshButton) {
          this.handleRefresh(refreshButton.dataset.refresh);
        }
      });
    },

    handleTabClick(button) {
      const tabId = button.dataset.tab;
      this.activateTab(tabId);
    },

    handleRefresh(cacheKey) {
      window.appCache?.remove(cacheKey);
      if (this.activeTab === "all-appointments") this.loadAppointments();
      if (this.activeTab === "reviews") this.loadReviews();
    },

    async handleDeleteReview(reviewId) {
      if (!confirm("Вы уверены, что хотите удалить этот отзыв?")) return;

      const { error } = await _supabase
        .from("reviews")
        .delete()
        .eq("id", reviewId);

      if (error) {
        alert(`Ошибка удаления отзыва: ${error.message}`);
        console.error("Ошибка удаления отзыва:", error);
      } else {
        window.appCache?.remove("admin_reviews");
        this.loadReviews(); // Перезагружаем данные для обновления таблицы
      }
    },

    // --- UI & TABS ---
    activateTab(tabId) {
      this.activeTab = tabId;

      this.elements.sidebarButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === tabId);
      });

      this.elements.tabContents.forEach((content) => {
        content.style.display =
          content.id === `tab-${tabId}` ? "block" : "none";
      });

      if (tabId === "all-appointments") this.loadAppointments();
      if (tabId === "reviews") this.loadReviews();
    },

    // --- DATA FETCHING & RENDERING ---
    async fetchAndCache(cacheKey, queryFn) {
      const cachedData = window.appCache?.get(cacheKey);
      if (cachedData) return { data: cachedData, error: null };

      const { data, error } = await queryFn();
      if (data) window.appCache?.set(cacheKey, data);
      return { data, error };
    },

    renderLoader(tbody, colspan) {
      tbody.innerHTML = `<tr><td colspan="${colspan}"><div class="loader"></div></td></tr>`;
    },

    renderError(tbody, colspan, message) {
      tbody.innerHTML = `<tr><td colspan="${colspan}" class="admin-table-empty-cell error-message">${message}</td></tr>`;
    },

    renderEmpty(tbody, colspan, message) {
      tbody.innerHTML = `<tr><td colspan="${colspan}" class="admin-table-empty-cell">${message}</td></tr>`;
    },

    // --- APPOINTMENTS ---
    async loadAppointments() {
      const tbody = this.elements.appointmentsTbody;
      if (!tbody) return;
      this.renderLoader(tbody, 5);

      const { data, error } = await this.fetchAndCache(
        "admin_appointments",
        () =>
          _supabase
            // Запрашиваем данные из нашего нового, удобного представления (VIEW)
            .from("detailed_appointments")
            .select("*")
            .order("appointment_time", { ascending: false }),
      );

      if (error) {
        console.error("Ошибка загрузки всех записей:", error);
        return this.renderError(tbody, 5, "Не удалось загрузить записи.");
      }
      if (data.length === 0) {
        return this.renderEmpty(tbody, 5, "Записей пока нет.");
      }

      tbody.innerHTML = data
        .map((app) => this.createAppointmentRow(app))
        .join("");
    },

    createAppointmentRow(app) {
      const date = new Date(app.appointment_time);
      const formattedDateTime = date.toLocaleString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

      return `
        <tr>
          <td>
            <div class="admin-table-user">
              <span>${app.user_full_name || "Пользователь не найден"}</span>
              <small>${app.user_email || "Email не найден"}</small>
            </div>
          </td>
          <td>${app.service_name || "N/A"}</td>
          <td>${app.specialist_full_name || "N/A"}</td>
          <td>${formattedDateTime}</td>
          <td><span class="status-badge status-${app.status.toLowerCase()}">${app.status}</span></td>
        </tr>
      `;
    },

    // --- REVIEWS ---
    async loadReviews() {
      const tbody = this.elements.reviewsTbody;
      if (!tbody) return;
      this.renderLoader(tbody, 5);

      const { data, error } = await this.fetchAndCache("admin_reviews", () =>
        _supabase
          .from("reviews")
          .select("id, author_name, rating, content, created_at")
          .order("created_at", { ascending: false }),
      );

      if (error) {
        console.error("Ошибка загрузки отзывов:", error);
        return this.renderError(tbody, 5, "Не удалось загрузить отзывы.");
      }
      if (data.length === 0) {
        return this.renderEmpty(tbody, 5, "Отзывов пока нет.");
      }

      tbody.innerHTML = data
        .map((review) => this.createReviewRow(review))
        .join("");
    },

    createReviewRow(review) {
      const reviewDate = new Date(review.created_at).toLocaleDateString(
        "ru-RU",
      );
      const starRating =
        "⭐".repeat(review.rating) + "☆".repeat(5 - review.rating);

      return `
        <tr>
          <td>${review.author_name}</td>
          <td>${starRating}</td>
          <td class="review-content-cell">${review.content || ""}</td>
          <td>${reviewDate}</td>
          <td class="admin-table-actions">
            <button class="btn-icon btn-danger" data-review-id="${review.id}" title="Удалить отзыв">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
              </svg>
            </button>
          </td>
        </tr>
      `;
    },
  };

  AdminPanel.init();
});
