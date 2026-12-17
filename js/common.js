(() => {
  const FAVORITES_KEY = "bs_favorites";

  /* ОПТИМИЗАЦИЯ 1: список «Избранного» разбирается из localStorage один раз
     и хранится в Set. Убраны повторные вызовы JSON.parse и линейный поиск
     по массиву при каждой проверке каждой кнопки. */
  let favoritesSet = null;

  function getFavoritesSet() {
    if (favoritesSet === null) {
      let ids = [];
      try {
        ids = JSON.parse(localStorage.getItem(FAVORITES_KEY)) ?? [];
      } catch {
        ids = [];
      }
      favoritesSet = new Set(ids.map(String));
    }
    return favoritesSet;
  }

  function getFavorites() {
    return [...getFavoritesSet()];
  }

  function setFavorites(ids) {
    favoritesSet = new Set(ids.map(String));
    localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favoritesSet]));
    updateFavoritesBadge();
  }

  function isFavorite(id) {
    return getFavoritesSet().has(String(id));
  }

  function toggleFavorite(id) {
    id = String(id);
    const fav = getFavoritesSet();
    if (fav.has(id)) fav.delete(id);
    else fav.add(id);
    setFavorites([...fav]);
    return fav.has(id);
  }

  function updateFavoritesBadge() {
    const count = getFavoritesSet().size;
    document.querySelectorAll("[data-fav-count]").forEach(el => {
      el.textContent = count;
    });
  }

  function syncFavoriteButtons(root = document) {
    const fav = getFavoritesSet();
    root.querySelectorAll("[data-fav-toggle]").forEach((btn) => {
      btn.classList.toggle("is-active", fav.has(btn.getAttribute("data-book-id")));
    });
  }

  function wireFavoriteButtons(root = document) {
    root.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-fav-toggle]");
      if (!btn) return;

      const id = btn.getAttribute("data-book-id");
      const active = toggleFavorite(id);

      document
        .querySelectorAll(`[data-fav-toggle][data-book-id="${CSS.escape(id)}"]`)
        .forEach((b) => b.classList.toggle("is-active", active));
    });

    /* ОПТИМИЗАЦИЯ 1: один проход по кнопкам вместо двух одинаковых */
    syncFavoriteButtons(root);
  }

  function wireHeaderSearch() {
    const form = document.querySelector("[data-header-search-form]");
    const input = document.querySelector("[data-header-search]");
    if (!form || !input) return;

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = input.value.trim();
      const url = new URL("library.html", window.location.href);
      if (q) url.searchParams.set("q", q);
      window.location.href = url.toString();
    });
  }

  window.BS = { 
    getFavorites, 
    setFavorites, 
    isFavorite, 
    toggleFavorite, 
    updateFavoritesBadge,
    wireFavoriteButtons,
    syncFavoriteButtons, };

  document.addEventListener("DOMContentLoaded", () => {
    updateFavoritesBadge();
    wireFavoriteButtons(document);
    wireHeaderSearch();
  });
})();

document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('[data-menu-toggle]');
    const nav = document.querySelector('[data-nav]');

    if (toggle && nav) {
        toggle.addEventListener('click', (e) => {
            e.preventDefault(); // На всякий случай, если это ссылка или кнопка в форме
            toggle.classList.toggle('is-active');
            nav.classList.toggle('is-open');
        });
    } else {
        console.error('Ошибка: Кнопка или навигация не найдены в DOM');
    }
});
