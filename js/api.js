/*  Booksharing — слой доступа к данным каталога.

    Один и тот же интерфейс для всех режимов (см. js/config.js):
        BS_API.list()        → Promise<массив записей>
        BS_API.get(id)       → Promise<запись | null>

    Запись: { id, title, author, year, description, cover, coverW, coverH,
              genre, lang, cond, distance }
*/
(() => {
  const cfg = (window.BS_CONFIG || {}).api || "json";

  const conf = window.BS_CONFIG || {};

  async function viaJson() {
    const res = await fetch(conf.jsonUrl || "data/books.json");
    if (!res.ok) throw new Error(`data/books.json: HTTP ${res.status}`);
    const data = await res.json();
    // в файле лежит объект { records: [...], video: {...} } или сразу массив
    return Array.isArray(data) ? data : data.records;
  }

  async function viaServer() {
    const base = conf.serverBase || "";
    const res = await fetch(`${base}/api/books`);
    if (!res.ok) throw new Error(`/api/books: HTTP ${res.status}`);
    return res.json();
  }

  async function viaSupabase() {
    const s = conf.supabase || {};
    if (!s.url || !s.anonKey) {
      throw new Error("Не заполнены url и anonKey в js/config.js (режим supabase)");
    }
    const res = await fetch(`${s.url}/rest/v1/${s.table || "books"}?select=*`, {
      headers: {
        apikey: s.anonKey,
        Authorization: `Bearer ${s.anonKey}`
      }
    });
    if (!res.ok) throw new Error(`Supabase: HTTP ${res.status}`);
    return res.json();
  }

  function loadList() {
    if (cfg === "server") return viaServer();
    if (cfg === "supabase") return viaSupabase();
    return viaJson();
  }

  let cachedList = null;

  window.BS_API = {
    async list() {
      cachedList = await loadList();
      return cachedList;
    },
    async get(id) {
      id = String(id);
      if (cfg === "server") {
        const res = await fetch(`${conf.serverBase || ""}/api/books/${encodeURIComponent(id)}`);
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`/api/books/${id}: HTTP ${res.status}`);
        return res.json();
      }
      if (!cachedList) cachedList = await loadList();
      return cachedList.find(b => String(b.id) === id) || null;
    }
  };
})();
