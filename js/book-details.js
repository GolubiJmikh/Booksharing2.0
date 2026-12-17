/*  book-details.html: карточка записи, данные приходят из API/БД
    (js/api.js, параметр ?id= в адресе). Плюс модалка подтверждения
    и мини-галерея. */

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function modal() {
  const openBtn = document.querySelector("[data-open-modal]");
  const backdrop = document.querySelector("[data-modal-backdrop]");
  const closeBtns = document.querySelectorAll("[data-close-modal]");
  if (!openBtn || !backdrop) return;

  const open = () => backdrop.classList.add("is-open");
  const close = () => backdrop.classList.remove("is-open");

  openBtn.addEventListener("click", open);
  closeBtns.forEach((btn) => btn.addEventListener("click", close));

  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
}

function wireGallery() {
  const mainImg = document.querySelector("[data-main-cover]");
  const thumbs = [...document.querySelectorAll("[data-thumb]")];
  if (!mainImg || thumbs.length === 0) return;

  thumbs.forEach(btn => {
    btn.addEventListener("click", () => {
      const src = btn.getAttribute("data-src");
      if (!src) return;
      mainImg.src = src;
      mainImg.removeAttribute("srcset"); // показываем выбранное фото целиком

      thumbs.forEach(t => t.classList.remove("is-active"));
      btn.classList.add("is-active");
    });
  });
}

/* Дополнительные фото страницы (старые снимки проекта) */
const EXTRA_PHOTOS = [
  { src: "assets/page.jpg", label: "Фото страницы" },
  { src: "assets/Без названия (10).jpg", label: "Фото 2" },
];

function renderBook(book) {
  const center = document.querySelector("[data-book-info]");
  document.title = `Букшеринг — ${book.title}`;

  const h1 = center?.querySelector("[data-book-title]");
  const author = center?.querySelector("[data-book-author]");
  const year = center?.querySelector("[data-book-year]");
  const desc = center?.querySelector("[data-book-desc]");
  if (h1) h1.textContent = book.title;
  if (author) author.textContent = book.author;
  if (year) year.textContent = book.year ? `Год издания: ${book.year}` : "";
  if (desc) {
    desc.innerHTML = String(book.description || "")
      .split(/\n{2,}/)
      .map(p => `<p>${esc(p)}</p>`)
      .join("");
  }

  /* Обложка: WebP-варианты через srcset, width/height — резерв места */
  const main = document.querySelector("[data-main-cover]");
  if (main) {
    main.src = `${book.cover}.jpg`;
    main.srcset = `${book.cover}-400.webp 400w, ${book.cover}-800.webp 800w`;
    main.sizes = "(max-width: 900px) calc(100vw - 96px), 420px";
    main.width = book.coverW;
    main.height = book.coverH;
    main.alt = `${book.title} — обложка`;
  }

  /* Галерея: обложка книги + общие фото страницы */
  const thumbs = document.querySelector("[data-thumbs]");
  if (thumbs) {
    const items = [
      { src: `${book.cover}-400.webp`, full: `${book.cover}.jpg`, label: "Обложка" },
      ...EXTRA_PHOTOS.map(p => ({ src: p.src, full: p.src, label: p.label })),
    ];
    thumbs.innerHTML = items.map((it, i) => `
      <button class="thumb${i === 0 ? " is-active" : ""}" type="button"
              data-thumb data-src="${esc(it.full)}" aria-label="${esc(it.label)}">
        <img src="${esc(it.src)}" alt="" loading="lazy" decoding="async">
      </button>`).join("");
    wireGallery();
  }

  /* Кнопка «в избранное» привязывается к id записи из API */
  const favBtn = document.querySelector("[data-fav-toggle]");
  if (favBtn) favBtn.setAttribute("data-book-id", String(book.id));
  window.BS?.syncFavoriteButtons(document);
}

function renderNotFound() {
  const center = document.querySelector("[data-book-info]");
  if (center) {
    center.innerHTML =
      `<h1 data-book-title>Книга не найдена</h1>` +
      `<p>Возможно, записи больше нет в каталоге. ` +
      `<a href="library.html">Вернуться в каталог</a></p>`;
  }
}

async function loadBook() {
  const id = new URLSearchParams(window.location.search).get("id") || "1";
  try {
    const book = await window.BS_API.get(id);
    if (book) renderBook(book);
    else renderNotFound();
  } catch (err) {
    console.error("Не удалось загрузить запись:", err);
    const center = document.querySelector("[data-book-info]");
    if (center) {
      center.innerHTML =
        `<h1>Не удалось загрузить запись</h1>` +
        `<p><small>${esc(err.message)}</small></p>` +
        `<p><a href="library.html">Вернуться в каталог</a></p>`;
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  modal();
  loadBook();
});
