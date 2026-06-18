const SUPABASE_URL = "https://jzksdrffywawbdmdlexu.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp6a3NkcmZmeXdhd2JkbWRsZXh1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgzNDIzMjQsImV4cCI6MjA5MzkxODMyNH0.KtV1wVjmXRuAqQe97mizKit3g6NBn3jL8o4bhG1TmOc";

const { createClient } = supabase;
const _supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

document.addEventListener("DOMContentLoaded", () => {
  const errorDiv = document.getElementById("auth-error");

  function showError(message) {
    if (errorDiv) {
      errorDiv.textContent = message;
      errorDiv.style.display = "block";
    }
  }

  function hideError() {
    if (errorDiv) {
      errorDiv.style.display = "none";
    }
  }

  document.querySelectorAll(".password-toggle").forEach((button) => {
    button.addEventListener("click", () => {
      const passwordInput = button.previousElementSibling;
      if (passwordInput.type === "password") {
        passwordInput.type = "text";
        button.textContent = "🙈";
      } else {
        passwordInput.type = "password";
        button.textContent = "👁️";
      }
    });
  });

  const phoneInputs = document.querySelectorAll('input[type="tel"]');
  if (phoneInputs.length > 0) {
    phoneInputs.forEach((phoneInput) => {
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
    });
  }

  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideError();

      const name = e.target.name.value;
      const email = e.target.email.value;
      const phone = e.target.phone.value.replace(/\D/g, "");
      const password = e.target.password.value;
      const confirmPassword = e.target["confirm-password"].value;

      if (password !== confirmPassword) {
        showError("Пароли не совпадают.");
        return;
      }
      if (password.length < 6) {
        showError("Пароль должен быть не менее 6 символов.");
        return;
      }

      const { data, error } = await _supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            phone: phone,
          },
        },
      });

      if (error) {
        showError(error.message);
      } else {
        // Показываем модальное окно успеха и перенаправляем на страницу входа.
        const modal = document.getElementById("success-modal");
        if (modal) {
          const modalTitle = modal.querySelector(".modal-title");
          const modalText = modal.querySelector(".modal-text");
          if (modalTitle)
            modalTitle.textContent = "Регистрация прошла успешно!";
          if (modalText)
            modalText.textContent = "Теперь вы можете войти в свой аккаунт.";
          modal.classList.add("visible");
        }
        setTimeout(() => {
          window.location.href = "login.html";
        }, 2000);
      }
    });
  }

  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideError();

      const email = e.target.email.value;
      const password = e.target.password.value;

      const { data, error } = await _supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        showError("Неверный email или пароль.");
      } else {
        const modal = document.getElementById("success-modal");
        if (modal) modal.classList.add("visible");
        setTimeout(() => {
          window.location.href = "index.html";
        }, 2000);
      }
    });
  }

  async function updateUserUI(session) {
    const user = session?.user;

    const authButtons = document.querySelector(".header-auth");
    const userSection = document.querySelector(".header-user");
    const userGreeting = document.getElementById("user-greeting");
    const logoutBtn = document.getElementById("logout-btn");
    const profileMenu = document.getElementById("profile-dropdown-menu");
    const dropdown = document.querySelector(".profile-dropdown");
    const dropdownBtn = document.getElementById("profile-dropdown-btn");

    if (user) {
      if (authButtons) authButtons.style.display = "none";
      if (userSection) {
        userSection.style.display = "flex";
        setTimeout(() => (userSection.style.opacity = "1"), 10);
      }
      if (userGreeting) {
        userGreeting.textContent = `Привет, ${user.user_metadata.full_name || user.email}!`;
      }

      if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
          await _supabase.auth.signOut();
          window.location.href = "index.html";
        });
      }

      const adminCacheKey = `is_admin_${user.id}`;

      const showAdminLink = () => {
        if (!document.getElementById("admin-link") && profileMenu) {
          const adminLink = document.createElement("a");
          adminLink.href = "admin.html";
          adminLink.id = "admin-link";
          adminLink.className = "profile-dropdown-item";
          adminLink.textContent = "Админ-панель";
          profileMenu.insertBefore(adminLink, profileMenu.firstChild);
        }
      };

      if (window.appCache?.get(adminCacheKey)) {
        showAdminLink();
      } else {
        const { data: profile, error } = await _supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (!error && profile && profile.role === "admin") {
          window.appCache?.set(adminCacheKey, true);
          showAdminLink();
        }
      }
    } else {
      if (userSection) userSection.style.display = "none";
      if (authButtons) {
        authButtons.style.display = "flex";
        setTimeout(() => (authButtons.style.opacity = "1"), 10);
      }
      const adminLink = document.getElementById("admin-link");
      if (adminLink) {
        adminLink.remove();
      }
    }
  }

  _supabase.auth.onAuthStateChange((event, session) => {
    updateUserUI(session);
  });

  const dropdown = document.querySelector(".profile-dropdown");
  const dropdownBtn = document.getElementById("profile-dropdown-btn");

  if (dropdown && dropdownBtn) {
    dropdownBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      dropdown.classList.toggle("open");
    });
  }

  document.addEventListener("click", (e) => {
    if (
      dropdown &&
      dropdown.classList.contains("open") &&
      !dropdown.contains(e.target)
    ) {
      dropdown.classList.remove("open");
    }
  });

  window.appCache = {
    get: (key) => {
      const data = sessionStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    },
    set: (key, value) => {
      sessionStorage.setItem(key, JSON.stringify(value));
    },
    remove: (key) => {
      sessionStorage.removeItem(key);
    },
  };

  function prefetchOnHover(selector, key, query) {
    const link = document.querySelector(selector);
    if (link) {
      link.addEventListener("mouseenter", async () => {
        if (!window.appCache.get(key)) {
          console.log(`Prefetching ${key}...`);
          const { data } = await query();
          if (data) {
            window.appCache.set(key, data);
            console.log(`Prefetched ${key} with ${data.length} items.`);
          }
        }
      });
    }
  }

  prefetchOnHover('a[href="services.html"]', "services", () =>
    _supabase
      .from("services")
      .select(
        "id, name, description, image_url, category, duration_minutes, price",
      )
      .order("id"),
  );
  prefetchOnHover('a[href="specialists.html"]', "specialists", () =>
    _supabase
      .from("specialists")
      .select(
        "id, full_name, photo_url, specialization_title, experience_years, bio",
      )
      .order("id"),
  );
});
