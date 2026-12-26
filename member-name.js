// Thành viên do quản trị tạo đăng nhập bằng tên, không cần email.
// Supabase Auth bắt buộc có email nên tên được gắn vào một tên miền nội bộ (.invalid: không bao giờ nhận thư).
const DOMAIN="@thanhvien.kimflora.invalid";
// "Kim Kim", "kimkim", "KIMKIM" là cùng một tên: bỏ dấu, bỏ khoảng trắng, viết thường.
export function normalizeLoginName(value){
 return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").replace(/\s+/g,"").toLowerCase();
}
// Trả địa chỉ dùng để đăng nhập, hoặc null nếu không hợp lệ. Nhập email thật vẫn dùng được.
export function loginToEmail(value){
 const raw=String(value||"").trim();
 if(raw.includes("@"))return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw)&&raw.length<=200?raw.toLowerCase():null;
 const name=normalizeLoginName(raw);
 return name.length>=3&&name.length<=40&&/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/.test(name)?name+DOMAIN:null;
}
export const isNamedLogin=email=>String(email||"").endsWith(DOMAIN);
export const emailToLogin=email=>isNamedLogin(email)?String(email).slice(0,-DOMAIN.length):String(email||"");
