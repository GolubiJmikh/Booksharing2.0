/*  Booksharing — настройки источника данных (лаб. работа №5)

    Режимы:
      "json"     — данные каталога лежат в data/books.json и отдаются как
                   обычный файл. Работает на статическом сервере
                   (python -m http.server 8000) — режим по умолчанию.
      "server"   — серверная часть server/app.py (Python, SQLite, реквизиты
                   и ключи читаются из переменных окружения).
      "supabase" — API сервиса БД Supabase (реквизиты — в настройках сервиса).

    Для локальной проверки оставьте api: "json" и запускайте
        python -m http.server 8000
    Для работы через серверную часть:
        1) в конфиге: api: "server"
        2) python3 server/app.py            (режим с БД и API)
*/
window.BS_CONFIG = {
  api: "json",

  /* режим "json" */
  jsonUrl: "data/books.json",

  /* режим "server" — пустая строка = тот же origin, что и сайт */
  serverBase: "",

  /* режим "supabase" — заполняется в настройках сервиса/конфиге */
  supabase: {
    url: "",        // напр. https://xxxx.supabase.co
    anonKey: "",    // anon public key (service_role в браузер не попадает!)
    table: "books"
  }
};
