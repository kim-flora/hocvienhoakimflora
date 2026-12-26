// Bộ nhớ đệm nội dung trên trình duyệt để giảm dữ liệu tải từ máy chủ.
// - Nội dung chỉ tải lại khi máy chủ báo có phiên bản mới.
// - Ảnh được tải riêng theo mã băm và giữ lại, mỗi ảnh chỉ tải một lần.
// Mọi lỗi của bộ nhớ đệm đều quay về cách tải đầy đủ như trước.
// Tên v1 từng bị trang học viên và trang quản trị dùng với kho khác nhau, làm hỏng bộ nhớ đệm.
const DB_NAME = "kf-content-cache-v2";
const OLD_DB_NAMES = ["kf-content-cache-v1"];
const TOKEN_RE = /kfimg:([0-9a-f]{32})/g;
const SAFE_URI_RE = /^data:image\/[A-Za-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/;
let dbPromise = null;
const OPEN_TIMEOUT_MS = 3000;
let dbUnavailable = false; // đã quá hạn một lần: bỏ qua bộ nhớ đệm cho tới khi tải lại trang

function dropOldDbs() {
  try { for (const name of OLD_DB_NAMES) indexedDB.deleteDatabase(name); } catch (_) {}
}

function openDb() {
  if (dbPromise) return dbPromise;
  if (dbUnavailable) return Promise.reject(new Error("indexedDB unavailable"));
  dropOldDbs();
  dbPromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in self)) { reject(new Error("no indexedDB")); return; }
    let settled = false;
    // Mở kho có thể bị treo (ví dụ một thẻ khác đang xóa bộ nhớ đệm): quá hạn thì tải thẳng từ máy chủ.
    const timer = setTimeout(() => { settled = true; dbUnavailable = true; reject(new Error("indexedDB timeout")); }, OPEN_TIMEOUT_MS);
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("docs")) db.createObjectStore("docs");
      if (!db.objectStoreNames.contains("imgs")) db.createObjectStore("imgs");
    };
    request.onsuccess = () => {
      const db = request.result;
      // Nhường kho khi thẻ khác cần xóa hoặc nâng cấp, để thẻ đó không bị chờ mãi.
      db.onversionchange = () => { db.close(); if (dbPromise === opened) dbPromise = null; };
      clearTimeout(timer);
      if (settled) { db.close(); return; }
      settled = true;
      resolve(db);
    };
    request.onerror = () => { clearTimeout(timer); settled = true; reject(request.error); };
    request.onblocked = () => { clearTimeout(timer); settled = true; reject(new Error("indexedDB blocked")); };
  }).catch(error => { if (dbPromise === opened) dbPromise = null; throw error; });
  const opened = dbPromise;
  return dbPromise;
}

async function getMany(store, keys) {
  const found = {};
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readonly");
      const os = tx.objectStore(store);
      for (const key of keys) {
        const r = os.get(key);
        r.onsuccess = () => { if (r.result !== undefined) found[key] = r.result; };
      }
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch (_) {}
  return found;
}

async function putMany(store, entries) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      const os = tx.objectStore(store);
      for (const [key, value] of entries) os.put(value, key);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch (_) {}
}

// Ảnh giữ chỗ: SVG rỗng, không có kích thước riêng nên trình duyệt vẫn dùng width/height của thẻ img.
export const PLACEHOLDER = "data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E#kfimg-";

// Lấy ảnh theo mã băm: có sẵn trong bộ nhớ đệm thì dùng, thiếu mới hỏi máy chủ.
export async function loadImages(call, hashes) {
  const images = await getMany("imgs", hashes);
  const missing = hashes.filter(h => typeof images[h] !== "string");
  for (let i = 0; i < missing.length; i += 40) {
    const chunk = missing.slice(i, i + 40);
    const result = await call({ images: chunk });
    const fresh = [];
    for (const hash of chunk) {
      const uri = result?.images?.[hash];
      if (typeof uri === "string" && SAFE_URI_RE.test(uri)) { images[hash] = uri; fresh.push([hash, uri]); }
    }
    if (fresh.length) await putMany("imgs", fresh);
  }
  return images;
}

async function hydrate(value, call) {
  if (value == null) return value;
  let text = JSON.stringify(value);
  const hashes = [...new Set(Array.from(text.matchAll(TOKEN_RE), m => m[1]))];
  if (!hashes.length) return value;
  const images = await loadImages(call, hashes);
  if (hashes.some(h => typeof images[h] !== "string")) throw new Error("Thiếu ảnh trong bộ nhớ đệm.");
  text = text.replace(TOKEN_RE, (_, hash) => images[hash]);
  return JSON.parse(text);
}

// call(extra) gửi đúng yêu cầu đọc hiện tại, thêm các trường trong extra.
// Trả về content_value đầy đủ (giống hệt kiểu đọc cũ).
// deferImages: trả về ngay với ảnh giữ chỗ, trang tự xin ảnh bằng loadImages khi cần (chỉ dùng để xem).
export async function readCached(call, key, { deferImages = false } = {}) {
  try {
    const cached = (await getMany("docs", [key]))[key];
    const have = cached && typeof cached.version === "string" ? cached.version : undefined;
    let result = await call(have ? { lite: true, have } : { lite: true });
    if (!result || result.lite !== true) return result?.value ?? null;
    let lite;
    if (result.unchanged && cached) lite = cached.value;
    else {
      if (result.unchanged) result = await call({ lite: true });
      lite = result.value ?? null;
      if (typeof result.version === "string" && lite != null) await putMany("docs", [[key, { version: result.version, value: lite }]]);
    }
    if (deferImages) return lite == null ? lite : JSON.parse(JSON.stringify(lite).replace(TOKEN_RE, (_, hash) => PLACEHOLDER + hash));
    return await hydrate(lite, call);
  } catch (error) {
    // Lỗi phân quyền giữ nguyên để trang xử lý như cũ.
    if (error && error.status) throw error;
    console.warn("Kim Flora cache:", error);
    const full = await call({});
    return full?.value ?? null;
  }
}

export async function clearContentCache() {
  dropOldDbs();
  try {
    if (dbPromise) { const db = await dbPromise.catch(() => null); db?.close(); dbPromise = null; }
    await new Promise(resolve => {
      const r = indexedDB.deleteDatabase(DB_NAME);
      r.onsuccess = r.onerror = r.onblocked = () => resolve();
    });
  } catch (_) {}
}
