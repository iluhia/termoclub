document.addEventListener("DOMContentLoaded", () => {
  const reviewForm = document.getElementById("review-form");
  const reviewAuthMessage = document.getElementById("review-auth-message");
  const reviewSubmittedMessage = document.getElementById(
    "review-submitted-message",
  );
  const reviewError = document.getElementById("review-error");
  const reviewNameInput = document.getElementById("review-name");

  async function checkUserForReviewForm(session) {
    const user = session?.user;

    if (user) {
      reviewAuthMessage.style.display = "none";

      const { data, error } = await _supabase
        .from("reviews")
        .select("id")
        .eq("user_id", user.id);

      if (!error && data && data.length > 0) {
        reviewForm.style.display = "none";
        reviewSubmittedMessage.style.display = "block";
      } else {
        reviewForm.style.display = "block";
        reviewSubmittedMessage.style.display = "none";
        if (reviewNameInput) {
          reviewNameInput.value = user.user_metadata.full_name || "";
        }
      }
    } else {
      reviewForm.style.display = "none";
      reviewAuthMessage.style.display = "block";
      reviewSubmittedMessage.style.display = "none";
    }
  }

  if (reviewForm) {
    reviewForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      reviewError.style.display = "none";

      if (!currentUser) {
        reviewError.textContent =
          "Для отправки отзыва необходимо авторизоваться.";
        reviewError.style.display = "block";
        return;
      }

      const formData = new FormData(reviewForm);
      const name = formData.get("name");
      const rating = formData.get("rating");
      const content = formData.get("text");

      if (!rating) {
        reviewError.textContent = "Пожалуйста, поставьте оценку.";
        reviewError.style.display = "block";
        return;
      }

      const { error } = await _supabase.from("reviews").insert([
        {
          author_name: name,
          rating: parseInt(rating),
          content: content,
          user_id: currentUser.id,
        },
      ]);

      if (error) {
        reviewError.textContent = `Ошибка: ${error.message}`;
        reviewError.style.display = "block";
      } else {
        // Очищаем кэш админ-панели, чтобы при следующем заходе загрузился свежий список
        window.appCache?.remove("admin_reviews");

        reviewForm.reset();
        document
          .querySelectorAll('input[name="rating"]')
          .forEach((r) => (r.checked = false));
        checkUserForReviewForm({ user: currentUser });
        loadReviews(true);
        alert("Спасибо за ваш отзыв!");
      }
    });
  }

  let currentUser = null;
  let currentReviewPage = 0;
  const REVIEWS_PER_PAGE = 10;

  async function init() {
    const {
      data: { session },
    } = await _supabase.auth.getSession();
    currentUser = session?.user;

    checkUserForReviewForm(session);

    loadReviews(true);
  }

  init();

  async function loadReviews(isInitial = false) {
    const reviewsList = document.getElementById("reviews-list");
    const loadMoreBtn = document.getElementById("load-more-reviews");
    if (!reviewsList) return;

    if (isInitial) {
      currentReviewPage = 0;
      reviewsList.innerHTML = '<div class="loader"></div>';
    }

    if (loadMoreBtn) {
      loadMoreBtn.disabled = true;
      loadMoreBtn.textContent = "Загрузка...";
    }

    const from = currentReviewPage * REVIEWS_PER_PAGE;
    const to = from + REVIEWS_PER_PAGE - 1;

    let data, error;

    ({ data, error } = await _supabase
      .from("reviews")
      .select("author_name, rating, content, created_at")
      .order("created_at", { ascending: false })
      .range(from, to));

    if (error) {
      reviewsList.innerHTML =
        '<p class="error-message">Не удалось загрузить отзывы.</p>';
      console.error("Error loading reviews:", error);
      if (loadMoreBtn) loadMoreBtn.style.display = "none";
      return;
    }

    displayReviews(data, isInitial);
  }

  function displayReviews(data, isInitial = false) {
    const reviewsList = document.getElementById("reviews-list");
    const loadMoreBtn = document.getElementById("load-more-reviews");
    if (isInitial) {
      reviewsList.innerHTML = "";
    }

    if (isInitial && data.length === 0) {
      reviewsList.innerHTML =
        '<p class="no-reviews-message">Отзывов пока нет. Будьте первым!</p>';
      if (loadMoreBtn) loadMoreBtn.style.display = "none";
      return;
    }

    data.forEach((review) => {
      const card = document.createElement("div");
      card.classList.add("review-card", "animate-on-scroll");

      const reviewDate = new Date(review.created_at).toLocaleDateString(
        "ru-RU",
      );
      const starRating =
        "&#9733;".repeat(review.rating) + "&#9734;".repeat(5 - review.rating);

      card.innerHTML = `
        <div class="review-card-header">
          <h3 class="review-author">${review.author_name}</h3>
          <div class="review-meta">
            <span class="review-rating">${starRating}</span>
            <span class="review-date">${reviewDate}</span>
          </div>
        </div>
        <p class="review-content">${review.content || ""}</p>
      `;
      reviewsList.appendChild(card);
    });

    if (loadMoreBtn) {
      if (data.length < REVIEWS_PER_PAGE) {
        loadMoreBtn.style.display = "none";
      } else {
        loadMoreBtn.style.display = "block";
        loadMoreBtn.disabled = false;
        loadMoreBtn.textContent = "Загрузить ещё";
        if (!loadMoreBtn.onclick) {
          loadMoreBtn.onclick = () => loadReviews();
        }
      }
    }

    currentReviewPage++;

    if (typeof observeNewElements === "function") {
      observeNewElements(".review-card.animate-on-scroll");
    }
  }
});
