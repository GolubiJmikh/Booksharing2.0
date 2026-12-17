#!/usr/bin/env python3
"""Booksharing — серверная часть (лабораторная работа №5).

Раздаёт статику сайта и REST API к базе данных SQLite:

    GET   /api/books        — список всех записей
    GET   /api/books/<id>   — одна запись (404, если нет)
    PATCH /api/books/<id>   — изменить название/описание записи
                              (JSON-тело: {"title": "..."} )

Реквизиты и ключи хранятся ТОЛЬКО в переменных окружения серверной части:

    PORT=8000                   порт (по умолчанию 8000)
    DB_PATH=server/books.db     путь к файлу базы данных
    ADMIN_TOKEN=<секрет>        ключ изменения записей. Если задан,
                                PATCH требует заголовок:
                                Authorization: Bearer <секрет>
                                Если не задан — изменение разрешено (демо).

Запуск:
    export ADMIN_TOKEN="мой-секретный-ключ"   # (в bash)
    python3 server/app.py
    → http://localhost:8000

В js/config.js при этом выставьте api: "server".
Без server-режима сайта достаточно обычного
    python -m http.server 8000   (данные из data/books.json).
"""
import json
import os
import sqlite3
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = int(os.environ.get("PORT", "8000"))
DB_PATH = Path(os.environ.get("DB_PATH", ROOT / "server" / "books.db"))
ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "")

FIELDS = ("id", "title", "author", "year", "description", "cover",
          "coverW", "coverH", "genre", "lang", "cond", "distance")


# ------------------------------------------------------------------ БД
def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def seed_if_empty():
    """Первый запуск: создаём таблицу и наполняем её из data/books.json."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = db()
    try:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS books (
                id          TEXT PRIMARY KEY,
                title       TEXT NOT NULL,
                author      TEXT,
                year        INTEGER,
                description TEXT,
                cover       TEXT,
                coverW      INTEGER,
                coverH      INTEGER,
                genre       TEXT,
                lang        TEXT,
                cond        TEXT,
                distance    REAL
            )
        """)
        n = conn.execute("SELECT COUNT(*) FROM books").fetchone()[0]
        if n == 0:
            src = ROOT / "data" / "books.json"
            with open(src, encoding="utf-8") as f:
                records = json.load(f)["records"]
            for r in records:
                conn.execute(
                    f"INSERT INTO books ({','.join(FIELDS)}) "
                    f"VALUES ({','.join(':' + f for f in FIELDS)})",
                    {k: r.get(k) for k in FIELDS})
            conn.commit()
            print(f"[db] {DB_PATH}: создана, загружено записей: {len(records)}")
        else:
            print(f"[db] {DB_PATH}: готова, записей: {n}")
    finally:
        conn.close()


def row_to_dict(row):
    return {k: row[k] for k in row.keys()}


# ------------------------------------------------------------- HTTP
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        sys.stderr.write("[server] %s\n" % (fmt % args))

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _api_books(self, book_id=None):
        try:
            conn = db()
            if book_id is None:
                rows = conn.execute(
                    "SELECT * FROM books ORDER BY CAST(id AS INTEGER)").fetchall()
                self._json(200, [row_to_dict(r) for r in rows])
            else:
                row = conn.execute(
                    "SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
                if row is None:
                    self._json(404, {"error": f"запись {book_id} не найдена"})
                else:
                    self._json(200, row_to_dict(row))
            conn.close()
        except Exception as e:  # noqa: BLE001
            self._json(500, {"error": str(e)})

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/books":
            return self._api_books()
        if path.startswith("/api/books/"):
            return self._api_books(path.rsplit("/", 1)[1])
        if path.startswith("/server/") or path == "/server":
            return self._json(403, {"error": "forbidden"})
        return super().do_GET()

    def do_PATCH(self):
        path = self.path.split("?", 1)[0]
        if not path.startswith("/api/books/"):
            return self._json(404, {"error": "not found"})
        book_id = path.rsplit("/", 1)[1]

        # Ключ из переменных окружения: если задан — обязателен в заголовке
        if ADMIN_TOKEN:
            auth = self.headers.get("Authorization", "")
            if auth != f"Bearer {ADMIN_TOKEN}":
                return self._json(401, {"error": "нужен Authorization: Bearer <ADMIN_TOKEN>"})

        try:
            length = int(self.headers.get("Content-Length", 0))
            payload = json.loads(self.rfile.read(length) or b"{}")
        except (ValueError, json.JSONDecodeError):
            return self._json(400, {"error": "некорректный JSON"})

        allowed = {k: payload[k] for k in ("title", "description", "author", "year")
                   if k in payload}
        if not allowed or not all(isinstance(v, str) or isinstance(v, int)
                                  for v in allowed.values()):
            return self._json(400, {"error": "ожидался JSON вида {\"title\": \"...\"}"})
        if "title" in allowed and not str(allowed["title"]).strip():
            return self._json(400, {"error": "название не может быть пустым"})

        conn = db()
        cur = conn.execute(
            f"UPDATE books SET {', '.join(k + ' = ?' for k in allowed)} WHERE id = ?",
            (*allowed.values(), book_id))
        conn.commit()
        row = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        conn.close()
        if cur.rowcount == 0 or row is None:
            return self._json(404, {"error": f"запись {book_id} не найдена"})
        self._json(200, row_to_dict(row))


def main():
    seed_if_empty()
    handler = partial(Handler, directory=str(ROOT))
    httpd = ThreadingHTTPServer(("0.0.0.0", PORT), handler)
    token_state = "задан" if ADMIN_TOKEN else "не задан (демо-режим)"
    print(f"Booksharing: http://localhost:{PORT}  (статика + API)")
    print(f"  БД: {DB_PATH}")
    print(f"  ADMIN_TOKEN: {token_state}")
    print(f"  В js/config.js для этого режима: api: \"server\"")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nОстановлено.")


if __name__ == "__main__":
    main()
