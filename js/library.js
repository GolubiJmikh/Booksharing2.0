/*  Каталог (library.html).
    Данные приходят из API/БД через js/api.js (см. js/config.js).
    Оптимизация изображений: srcset (WebP 400w/800w) + sizes + width/height
    (резерв места) + loading="lazy" для карточек ниже первого экрана.
*/

/* ОПТИМИЗАЦИЯ 1: результаты повторяющихся запросов к DOM сохраняются */
const domCache = {};

function getCached(key, selector) {
  if (!(key in domCache)) domCache[key] = document.querySelector(selector);
  return domCache[key];
}

function getCheckedValues(name) {
  const key = "inputs:" + name;
  let inputs = domCache[key];
  if (!inputs) {
    inputs = domCache[key] = [...document.querySelectorAll(`input[name="${name}"]`)];
  }
  return inputs.filter(i => i.checked).map(i => i.value);
}

/* Данные каталога (заполняются после ответа API) */
let BOOKS = [];

/* ОПТИМИЗАЦИЯ 1: поисковые строки (название + автор) вычисляются один раз
   при получении данных, а не заново для каждой книги при каждом нажатии клавиши */
let SEARCH_INDEX = [];

function buildSearchIndex() {
  SEARCH_INDEX = BOOKS.map(b => ({
    book: b,
    haystack: (b.title + " " + b.author).toLowerCase(),
  }));
}

/* Экранирование для безопасной вставки данных из API в HTML */
function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

/* sizes под сетку library.css:
   >1100px: 3 колонки в контенте (контейнер 1180 - сайдбар 280 - gap 22)
   820–1100: 2 колонки рядом с сайдбаром
   520–820:  2 колонки, сайдбар сверху
   ≤520:     1 колонка */
const CARD_SIZES =
  "(max-width: 520px) calc(100vw - 48px), " +
  "(max-width: 820px) calc(50vw - 33px), " +
  "(max-width: 1100px) calc(50vw - 184px), 280px";

function applyFilters() {
  const q = (getCached("search", "[data-library-search]")?.value || "").trim().toLowerCase();
  const genres = new Set(getCheckedValues("genre"));
  const langs = new Set(getCheckedValues("lang"));
  const conds = new Set(getCheckedValues("cond"));

  const result = SEARCH_INDEX
    .filter(({ book: b, haystack }) => {
      const matchesQ = !q || haystack.includes(q);
      const matchesGenre = genres.size === 0 || genres.has(b.genre);
      const matchesLang = langs.size === 0 || langs.has(b.lang);
      const matchesCond = conds.size === 0 || conds.has(b.cond);
      return matchesQ && matchesGenre && matchesLang && matchesCond;
    })
    .map(({ book }) => book);
  return result;
}

function render(list) {
  const grid = getCached("grid", "[data-grid]");
  if (!grid) return;

  if (list.length === 0) {
    grid.innerHTML = `<p class="grid-msg">Ничего не найдено — измените запрос или фильтры.</p>`;
    return;
  }

  grid.innerHTML = list.map(b => `
    <article class="card book-card" data-book-card>
    <a href="book-details.html?id=${encodeURIComponent(b.id)}">
      <div class="cover">
        <img src="${esc(b.cover)}.jpg"
             srcset="${esc(b.cover)}-400.webp 400w, ${esc(b.cover)}-800.webp 800w"
             sizes="${CARD_SIZES}"
             width="${esc(b.coverW)}" height="${esc(b.coverH)}"
             loading="lazy" decoding="async"
             alt="Обложка: ${esc(b.title)}">
      </div>

      <p class="title">${esc(b.title)}</p>
    </a>
      <p class="author">${esc(b.author)}</p>
      <p class="distance">${esc(b.distance)} км от вас</p>

      <button class="icon-btn icon-heart" type="button" data-fav-toggle
        data-book-id="${esc(b.id)}" aria-label="Добавить в избранное">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 21s-7.2-4.7-9.6-8.5C.2 9.1 1.6 5.6 5 4.7c2-.5 4 .3 5.1 2 1.1-1.7 3.1-2.5 5.1-2 3.4.9 4.8 4.4 2.6 7.8C19.2 16.3 12 21 12 21z" />
        </svg>
      </button>
    </article>
  `).join("");
  window.BS?.syncFavoriteButtons(grid);
}

function syncFromQueryString() {
  const url = new URL(window.location.href);
  const q = url.searchParams.get("q");
  const input = document.querySelector("[data-library-search]");
  if (q && input) input.value = q;
}

/* ОПТИМИЗАЦИЯ 2 (Вариант А — Debounce): итоговый результат после паузы.
   Поиск при вводе не пересчитывается на каждое нажатие клавиши. */
function debounce(fn, delay) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

function wire() {
  const input = document.querySelector("[data-library-search]");
  const filters = document.querySelector("[data-filters]");

  const update = () => render(applyFilters());

  input?.addEventListener("input", debounce(update, 300));
  filters?.addEventListener("change", update);

  syncFromQueryString();
  update();
}

async function loadCatalog() {
  const grid = document.querySelector("[data-grid]");
  try {
    BOOKS = await window.BS_API.list();
    buildSearchIndex();
    wire();
  } catch (err) {
    console.error("Не удалось загрузить каталог:", err);
    if (grid) {
      grid.innerHTML =
        `<p class="grid-msg">Не удалось загрузить данные каталога.<br>` +
        `Запустите сайт через <code>python -m http.server 8000</code> ` +
        `(или проверьте источник данных в <code>js/config.js</code>).<br>` +
        `<small>${esc(err.message)}</small></p>`;
    }
  }
}

document.addEventListener("DOMContentLoaded", loadCatalog);

function initFilters() {
    const sidebar = document.querySelector('[data-filters]');
    const toggle = document.querySelector('[data-filter-toggle]');

    if (sidebar && toggle) {
        toggle.addEventListener('click', () => {
            sidebar.classList.toggle('is-open');
        });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    initFilters();  // Инициализация сворачивания фильтров
});
