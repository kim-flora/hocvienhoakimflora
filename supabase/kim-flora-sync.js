/**
 * Kim Flora: explicit two-way snapshot sync between GitHub Pages browser storage
 * and the Supabase tables protected by Row Level Security (RLS).
 * NOT auto-enabled on the live site; migration must be reviewed and tested.
 * The caller supplies an authenticated Supabase JS v2 client.
 *
 * Safety: no automatic destructive overwrite; download preview and backup first.
 * Only known Kim Flora content keys; NEVER sync PINs, sessions or credentials.
 */
const DB_NAME = "kimflora_durable_v1";
const STORE = "records";
const IGNORE = new Set(["kimflora_auth","kimflora_owner_pin_v2","kimflora_role_v2"]);
const PREFIX = "snapshot/";
const matches = key => /^(kimflora_|kf_)/i.test(key) && !IGNORE.has(key) && !/(?:^|[_:-])(?:auth|password|secret|token|session|pin)(?:$|[_:-])/i.test(key);

function openLocalDB() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function dbAll() {
  const db=await openLocalDB();
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,"readonly");
      const obj=tx.objectStore(STORE), keys=obj.getAllKeys(), values=obj.getAll();
      tx.oncomplete=()=>resolve(Object.fromEntries(keys.result.map((k,i)=>[k,values.result[i]]).filter(([k])=>matches(String(k)))));
      tx.onerror=()=>reject(tx.error);
    });
  } finally { db.close(); }
}
async function dbWrite(entries) {
  if (!entries.length) return;
  const db=await openLocalDB();
  try {
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,"readwrite"), obj=tx.objectStore(STORE);
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
      try {
        entries.forEach(([key,value])=>obj.put(value,key));
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally { db.close(); }
}
export async function captureLocalSnapshot() {
  const local={};
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(matches(k)) local[k]=localStorage.getItem(k);
  }
  const indexed=await dbAll();
  return { format:1, capturedAt:new Date().toISOString(),local,indexed };
}
export function downloadSnapshotFile(snapshot) {
  const blob=new Blob([JSON.stringify(snapshot)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="kimflora-backup-"+new Date().toISOString().replace(/[:.]/g,"-")+".json";
  a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function isRecord(value) {
  return value !== null && typeof value === "object"
    && [Object.prototype, null].includes(Object.getPrototypeOf(value));
}
function isJsonValue(value, ancestors = new Set()) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if ((!Array.isArray(value) && !isRecord(value)) || ancestors.has(value)) return false;
  ancestors.add(value);
  const valid = Object.values(value).every(entry => isJsonValue(entry, ancestors));
  ancestors.delete(value);
  return valid;
}
function validateSnapshot(s) {
  if (!isRecord(s) || s.format !== 1 || !isRecord(s.local) || !isRecord(s.indexed)) {
    throw new Error("Định dạng sao lưu không hợp lệ.");
  }
  for (const [key, value] of Object.entries(s.local)) {
    if (!matches(key) || typeof value !== "string") throw new Error("Dữ liệu localStorage không hợp lệ: " + key);
  }
  for (const [key, value] of Object.entries(s.indexed)) {
    if (!matches(key) || !isJsonValue(value)) throw new Error("Dữ liệu IndexedDB không hợp lệ: " + key);
  }
}
export async function uploadLocalSnapshot(client) {
  const {data:check,error:checkError}=await client.rpc("kf_is_admin");
  if(checkError||check!==true) throw new Error("Chỉ quản trị viên mới được đồng bộ dữ liệu lên máy chủ.");
  const {data:userInfo,error:userError}=await client.auth.getUser();
  if(userError||!userInfo?.user?.id) throw new Error("Phiên đăng nhập không hợp lệ.");
  const snapshot=await captureLocalSnapshot();
  validateSnapshot(snapshot);
  const {error}=await client.from("kf_content").upsert({
    content_key:PREFIX+"current",
    content_value:snapshot,
    updated_at:new Date().toISOString(),
    updated_by:userInfo.user.id
  },{onConflict:"content_key"});
  if(error) throw error;
  return { localKeys:Object.keys(snapshot.local).length, indexedKeys:Object.keys(snapshot.indexed).length };
}
export async function downloadServerSnapshot(client) {
  const {data,error}=await client.from("kf_content").select("content_value,updated_at").eq("content_key",PREFIX+"current").maybeSingle();
  if(error) throw error;
  if(!data) return null;
  validateSnapshot(data.content_value);
  return {snapshot:data.content_value,updatedAt:data.updated_at};
}
export async function restoreSnapshotAfterBackup(snapshot,{confirmed=false}={}){
  validateSnapshot(snapshot);
  if(!confirmed) throw new Error("Phải xác nhận đã tải bản sao lưu và chấp thuận thay thế dữ liệu cục bộ.");
  const changes = [];
  try {
    for (const [key, value] of Object.entries(snapshot.local)) {
      const previous = localStorage.getItem(key);
      if (value === previous) continue;
      localStorage.setItem(key, value);
      changes.push({key, value, previous});
    }
    await dbWrite(Object.entries(snapshot.indexed));
  } catch (error) {
    try {
      // Free replaced entries first, and leave edits made by another tab alone.
      const unchanged = changes.filter(({key, value}) => localStorage.getItem(key) === value);
      for (const {key} of unchanged) localStorage.removeItem(key);
      for (const {key, previous} of unchanged) {
        if (previous !== null) localStorage.setItem(key, previous);
      }
    } catch (rollbackError) {
      throw new AggregateError([error, rollbackError], "Không thể hoàn tác đầy đủ. Hãy dùng bản sao lưu.");
    }
    throw error;
  }
  return true;
}
