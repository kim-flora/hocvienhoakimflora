import { createClient } from "npm:@supabase/supabase-js@2";
const url=Deno.env.get("SUPABASE_URL")!;
const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anonKey=Deno.env.get("SUPABASE_ANON_KEY")!;
const pepper=Deno.env.get("KF_GUEST_PEPPER");
const service=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
const enc=new TextEncoder();
const cors={"Access-Control-Allow-Origin":"https://kim-flora.github.io","Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Content-Type":"application/json","Cache-Control":"no-store"};
const out=(code:number,value:unknown)=>new Response(JSON.stringify(value),{status:code,headers:cors});
// Nén gzip các phản hồi lớn để giảm dữ liệu tải ra (egress).
async function outZip(req:Request,code:number,value:unknown){
 const body=JSON.stringify(value);
 if(body.length<2048||!/\bgzip\b/i.test(req.headers.get("Accept-Encoding")||""))return out(code,value);
 try{
  const stream=new Blob([body]).stream().pipeThrough(new CompressionStream("gzip"));
  const zipped=await new Response(stream).arrayBuffer();
  return new Response(zipped,{status:code,headers:{...cors,"Content-Encoding":"gzip","Vary":"Accept-Encoding"}});
 }catch(_){return new Response(body,{status:code,headers:cors});}
}
const LITE_KEYS=new Set(["published/main","published/snapshot"]);
// Bản rút gọn: ảnh nhúng thay bằng kfimg:<md5>; trả {unchanged:true} nếu trình duyệt đã có đúng phiên bản.
async function readPart(req:Request,b:Record<string,unknown>,key:string){
 if(Array.isArray(b.images)){
  const hashes=b.images.map(String).filter(h=>/^[0-9a-f]{32}$/.test(h)).slice(0,80);
  if(!hashes.length)return out(200,{images:{}});
  const {data,error}=await service.rpc("kf_service_read_images",{p_hashes:hashes});
  if(error)throw error;
  return await outZip(req,200,{images:data||{}});
 }
 if(b.lite===true&&LITE_KEYS.has(key)){
  const have=typeof b.have==="string"&&/^[0-9a-f]{32}$/.test(b.have)?b.have:null;
  const {data,error}=await service.rpc("kf_service_read_lite",{p_key:key,p_have:have});
  if(error)throw error;
  return await outZip(req,200,{lite:true,...(data||{value:null})});
 }
 return await readVersioned(req,key,b.have);
}
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
const bytes=(input:string)=>new Uint8Array((input.match(/.{2}/g)||[]).map(x=>parseInt(x,16)));
function random(n:number){const b=new Uint8Array(n);crypto.getRandomValues(b);return hex(b);}
async function digest(value:string){return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(value))));}
async function hmac(value:string){
 const k=await crypto.subtle.importKey("raw",enc.encode(pepper!),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return hex(new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(value))));
}
async function hashPassword(password:string,salt:string){
 const k=await crypto.subtle.importKey("raw",enc.encode(password+pepper),"PBKDF2",false,["deriveBits"]);
 return hex(new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",salt:bytes(salt),iterations:310000,hash:"SHA-256"},k,256)));
}
function equal(a:string,b:string){const x=enc.encode(a),y=enc.encode(b);let diff=x.length^y.length;for(let i=0;i<Math.max(x.length,y.length);i++)diff|=(x[i]||0)^(y[i]||0);return diff===0;}
async function rpc(action:string,p:Record<string,unknown>){
 const {data,error}=await service.rpc("kf_server_guest",{action,p});
 if(error?.code==="23505"&&action==="create-guest")return {duplicate:true};
 if(error)throw new Error("Server data unavailable");
 return data;
}
// Client that acts as the signed-in caller, so database functions check their own rights.
function callerClient(req:Request){
 const token=req.headers.get("Authorization")?.replace(/^Bearer\s+/i,"");
 if(!token)return null;
 return {token,client:createClient(url,anonKey,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}})};
}
async function adminUserId(req:Request){
 const caller=callerClient(req);
 if(!caller)return null;
 const {data,error}=await caller.client.auth.getUser(caller.token);
 if(error||!data?.user?.id)return null;
 const {data:allowed,error:allowError}=await caller.client.rpc("kf_is_admin");
 return !allowError&&allowed===true?data.user.id:null;
}
async function isAdmin(req:Request){return (await adminUserId(req))!==null;}
const memberEmail=(value:unknown)=>{const email=String(value||"").trim().toLowerCase();return email.length<=200&&/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)?email:null;};
// Tên đăng nhập không cần email được gắn vào tên miền nội bộ; phải khớp member-name.js.
const NAME_DOMAIN="@thanhvien.kimflora.invalid";
const namedEmail=(value:unknown)=>{
 const name=String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").replace(/\s+/g,"").toLowerCase();
 return name.length>=3&&name.length<=40&&/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/.test(name)?name+NAME_DOMAIN:null;
};
const memberPassword=(value:unknown)=>typeof value==="string"&&value.length>=8&&value.length<=128&&value.trim()===value?value:null;
// published/snapshot is stored one key per row; assemble it on the server.
async function readContent(key:string){
 if(key==="published/snapshot"){
  const {data,error}=await service.rpc("kf_service_read_snapshot");
  if(error)throw error;
  return data??null;
 }
 const {data,error}=await service.from("kf_content").select("content_value").eq("content_key",key).maybeSingle();
 if(error)throw error;
 return data?.content_value??null;
}
// Fingerprint computed inside Postgres (kf_service_content_version), so checking
// for changes does not move the document. Returns null if the migration is missing.
async function contentVersion(key:string){
 const {data,error}=await service.rpc("kf_service_content_version",{p_key:key});
 if(error){console.warn("kf-guest-access: content version unavailable");return null;}
 return typeof data==="string"&&data?data:null;
}
// Clients send the version they already cached as `have`; skip the body when it still matches.
// The version is taken before the read, so a concurrent publish only causes one extra download.
async function readVersioned(req:Request,key:string,have:unknown){
 const version=await contentVersion(key);
 if(version&&typeof have==="string"&&have===version)return out(200,{unchanged:true,version});
 return await outZip(req,200,{value:await readContent(key),version});
}
const validDevice=(device:string)=>/^[a-f0-9]{64}$/.test(device);
const normalizeName=(name:string)=>name.trim().normalize("NFC").toLocaleLowerCase("vi");
const guestLookup=(name:string,password:string)=>hmac("guest-login:"+JSON.stringify([normalizeName(name),password]));
async function validGuest(session:string,device:string){
 if(!/^[a-f0-9]{64}$/.test(session)||!validDevice(device))return false;
 const result=await rpc("session-valid",{token_digest:await digest(session),device_digest:await digest(device)});
 return result.valid===true;
}
async function login(name:string,password:string,device:string,req:Request){
 if(!name.trim()||name.length>120||!validDevice(device))return out(400,{error:"Nhập tên học viên và bật bộ nhớ trình duyệt để đăng nhập."});
 if(password.length<12||password.length>256)return out(401,{error:"Mật khẩu không hợp lệ."});
 // Include the normalized account so unrelated users sharing a network have separate budgets.
 const edgeIp=req.headers.get("cf-connecting-ip")?.trim();
 const bucket=await hmac("failed-login:"+JSON.stringify([normalizeName(name),edgeIp||null]));
 const reservation=await service.rpc("kf_guest_reserve_login",{bucket});
 if(reservation.error)throw new Error("Login limiter unavailable");
 if(reservation.data===null)return out(429,{error:"Thử quá nhiều lần. Vui lòng thử lại sau."});
 const attemptId=reservation.data;
 let failed=false;
 try{
  let match=await rpc("credential",{lookup_digest:await guestLookup(name,password)});
  // Legacy random passwords were indexed independently of the name.
  if(!match.id&&/^[a-f0-9]{48}$/.test(password)){
   match=await rpc("credential",{lookup_digest:await hmac("password:"+password)});
  }
  const calculated=await hashPassword(password,match.password_salt||"00000000000000000000000000000000");
  if(!match.id||match.revoked||!equal(calculated,match.password_hash||"")||normalizeName(name)!==normalizeName(match.label)){
   failed=true;
   return out(401,{error:"Tên hoặc mật khẩu không đúng, đã hết hạn hoặc đã bị thu hồi."});
  }
  const session=random(32);
  const result=await rpc("create-session",{token_digest:await digest(session),guest_id:match.id,device_digest:await digest(device)});
  if(!result.ok)return out(403,{error:"Mã này đã gắn với một trình duyệt khác hoặc đã hết hiệu lực. Hãy liên hệ Kim Flora."});
  return out(200,{session});
 }finally{
  if(!failed){
   const {error}=await service.rpc("kf_guest_release_login",{bucket,attempt_id:attemptId});
   if(error)console.error("kf-guest-access: unable to release login reservation");
  }
 }
}
// Thành viên trả phí (Supabase Auth): máy chủ kiểm tra còn hạn trước khi trả nội dung.
async function memberUser(req:Request){
 const token=req.headers.get("Authorization")?.replace(/^Bearer\s+/i,"");
 if(!token)return null;
 const {data,error}=await service.auth.getUser(token);
 if(error||!data?.user?.id)return null;
 return data.user;
}
async function memberAccess(req:Request,device:string,claim:boolean){
 if(!validDevice(device))return {code:400,error:"Hãy bật bộ nhớ trình duyệt để xem tài liệu."};
 const user=await memberUser(req);
 if(!user)return {code:401,error:"Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."};
 if(await isAdmin(req))return {code:200};
 const {data,error}=await service.rpc("kf_member_access",{p_user:user.id,p_device:await digest(device),p_claim:claim});
 if(error)throw new Error("Member access unavailable");
 if(!data?.active)return {code:402,error:"Tài khoản chưa có gói hoặc gói đã hết hạn."};
 if(!data.device_ok)return {code:409,error:"Tài khoản vừa được mở trên một thiết bị khác. Mỗi tài khoản chỉ xem trên một thiết bị cùng lúc."};
 return {code:200};
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return out(405,{error:"Method not allowed"});
 if(!pepper||pepper.length<32)return out(503,{error:"Máy chủ chưa cấu hình bảo mật."});
 try{
  const b=await req.json().catch(()=>null);
  if(!b||typeof b!=="object")return out(400,{error:"Yêu cầu không hợp lệ."});
  const action=b.action;
  const device=String(b.device||"");
  if(action==="login")return await login(String(b.name||""),String(b.password||""),device,req);
  if(action==="guest-status")return await validGuest(String(b.session||""),device)
   ?out(200,{ok:true}):out(401,{error:"Phiên truy cập đã hết hạn hoặc bị thu hồi."});
  if(action==="guest-read"){
   if(!await validGuest(String(b.session||""),device))return out(401,{error:"Phiên khách hết hạn hoặc đã bị thu hồi."});
   const key=String(b.key||"");
   if(!/^published\/[A-Za-z0-9_-]{1,100}$/.test(key))return out(400,{error:"Khóa nội dung không hợp lệ."});
   return await readPart(req,b,key);
  }
  if(action==="guest-logout"){
   const session=String(b.session||"");
   if(/^[a-f0-9]{64}$/.test(session)&&validDevice(device))await rpc("logout",{token_digest:await digest(session),device_digest:await digest(device)});
   return out(200,{ok:true});
  }
  if(action==="member-signup"){
   // Tạo tài khoản đã xác nhận sẵn: khách không phải chờ email xác nhận.
   const email=String(b.email||"").trim().toLowerCase();
   const password=typeof b.password==="string"?b.password:"";
   if(email.length>200||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||email.endsWith(NAME_DOMAIN))return out(400,{error:"Email không hợp lệ."});
   if(password.length<8||password.length>128)return out(400,{error:"Mật khẩu cần từ 8 đến 128 ký tự."});
   const edgeIp=req.headers.get("cf-connecting-ip")?.trim()||"unknown";
   const reservation=await service.rpc("kf_guest_reserve_login",{bucket:await hmac("member-signup:"+edgeIp)});
   if(reservation.error)throw new Error("Signup limiter unavailable");
   if(reservation.data===null)return out(429,{error:"Đăng ký quá nhiều lần. Vui lòng thử lại sau."});
   const {error}=await service.auth.admin.createUser({email,password,email_confirm:true});
   if(error){
    if(/already|exists|registered/i.test(error.message))return out(409,{error:"Email này đã có tài khoản. Hãy đăng nhập hoặc dùng Quên mật khẩu."});
    if(/password/i.test(error.message))return out(400,{error:"Mật khẩu quá yếu. Hãy dùng ít nhất 8 ký tự, có chữ và số."});
    console.error("member-signup",error.message);
    return out(400,{error:"Chưa tạo được tài khoản. Vui lòng thử lại."});
   }
   return out(200,{ok:true});
  }
  // Thành viên tự đổi tên đăng nhập (chỉ tài khoản dùng tên, không áp dụng cho tài khoản email).
  if(action==="member-rename"){
   const user=await memberUser(req);
   if(!user)return out(401,{error:"Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."});
   if(!user.email?.endsWith(NAME_DOMAIN))return out(400,{error:"Tài khoản này đăng nhập bằng email, không đổi tên được."});
   const email=namedEmail(b.name);
   if(!email)return out(400,{error:"Tên đăng nhập cần 3–40 ký tự, chỉ gồm chữ, số và dấu . _ - ở giữa."});
   if(email===user.email)return out(400,{error:"Đây đang là tên đăng nhập của bạn."});
   const reservation=await service.rpc("kf_guest_reserve_login",{bucket:await hmac("member-rename:"+user.id)});
   if(reservation.error)throw new Error("Rename limiter unavailable");
   if(reservation.data===null)return out(429,{error:"Thử quá nhiều lần. Vui lòng thử lại sau."});
   const {error}=await service.auth.admin.updateUserById(user.id,{email,email_confirm:true,user_metadata:{...user.user_metadata,display_name:email.slice(0,-NAME_DOMAIN.length)}});
   if(error){
    if(/already|exists|registered/i.test(error.message))return out(409,{error:"Tên đăng nhập này đã có người dùng. Hãy chọn tên khác."});
    console.error("member-rename",error.message);
    return out(400,{error:"Chưa đổi được tên đăng nhập. Vui lòng thử lại."});
   }
   return out(200,{ok:true});
  }
  if(action==="member-read"||action==="member-status"){
   const access=await memberAccess(req,device,action==="member-read");
   if(access.code!==200)return out(access.code,{error:access.error});
   if(action==="member-status")return out(200,{ok:true});
   const key=String(b.key||"");
   if(!/^published\/[A-Za-z0-9_-]{1,100}$/.test(key))return out(400,{error:"Khóa nội dung không hợp lệ."});
   return await readPart(req,b,key);
  }
  if(!await isAdmin(req))return out(403,{error:"Chỉ quản trị viên có quyền thực hiện."});
  if(action==="create-guest"){
   const label=String(b.label||"").trim();
   if(label.length<1||label.length>120)return out(400,{error:"Tên khách không hợp lệ."});
   const password=typeof b.password==="string"?b.password:"";
   if(password.trim().length<12||password.length>128)return out(400,{error:"Mật khẩu học viên cần từ 12 đến 128 ký tự."});
   if(/^[a-f0-9]{48}$/.test(password)){
    const existing=await rpc("credential",{lookup_digest:await hmac("password:"+password)});
    if(existing.id&&normalizeName(existing.label)===normalizeName(label))
     return out(409,{error:"Tên và mật khẩu này đã được cấp. Vui lòng chọn mật khẩu khác."});
   }
   const salt=random(16);
   const guest=await rpc("create-guest",{label,lookup_digest:await guestLookup(label,password),password_hash:await hashPassword(password,salt),password_salt:salt});
   if(guest.duplicate)return out(409,{error:"Tên và mật khẩu này đã được cấp. Vui lòng chọn mật khẩu khác."});
   return out(200,{expires_at:guest.expires_at});
  }
  if(action==="list-guests"){
   const guests=await rpc("list-guests",{});
   return out(200,{guests});
  }
  if(action==="revoke-guest"||action==="delete-guest"){
   const id=String(b.id||"");
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return out(400,{error:"ID không hợp lệ."});
   const result=await rpc(action,{id});
   if(!result.ok)return out(409,{error:"Hãy thu hồi mã Guest trước khi xóa."});
   return out(200,{ok:true});
  }
  // Quản trị tạo tài khoản thành viên. Mật khẩu chỉ chuyển cho Supabase Auth (lưu dạng băm), không trả lại, không ghi log.
  if(action==="create-member"){
   const email=memberEmail(b.email);
   const password=memberPassword(b.password);
   const name=String(b.name||"").trim().normalize("NFC");
   if(!email)return out(400,{error:"Email không hợp lệ."});
   if(!password)return out(400,{error:"Mật khẩu cần 8–128 ký tự, không có khoảng trắng ở đầu hoặc cuối."});
   if(name.length<1||name.length>80)return out(400,{error:"Tên đăng nhập cần 1–80 ký tự."});
   const tier=b.tier===undefined||b.tier===null||b.tier===""?null:String(b.tier);
   if(tier!==null&&tier!=="basic"&&tier!=="pro")return out(400,{error:"Gói không hợp lệ."});
   const expiresAt=tier===null?null:new Date(String(b.expires_at||""));
   if(tier!==null&&(!expiresAt||Number.isNaN(expiresAt.getTime())||expiresAt.getTime()<=Date.now()))return out(400,{error:"Hạn dùng phải là một ngày trong tương lai."});
   const {data,error}=await service.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{display_name:name,created_by_admin:true}});
   if(error||!data?.user?.id){
    if(error&&/already|exists|registered/i.test(error.message))return out(409,{error:"Email này đã có tài khoản."});
    if(error&&/password/i.test(error.message))return out(400,{error:"Mật khẩu chưa đạt yêu cầu bảo mật của hệ thống. Hãy dùng mật khẩu dài hơn, có chữ và số."});
    console.error("create-member",error?.message||"no user");
    return out(400,{error:"Chưa tạo được tài khoản. Vui lòng thử lại."});
   }
   let warning=null;
   if(tier!==null){
    const caller=callerClient(req)!;
    const {error:expiryError}=await caller.client.rpc("kf_admin_set_member_expiry",{p_user:data.user.id,p_expires_at:expiresAt!.toISOString(),p_tier:tier});
    if(expiryError){console.error("create-member expiry",expiryError.message);warning="Đã tạo tài khoản nhưng chưa đặt được hạn dùng. Hãy đặt hạn trong danh sách thành viên.";}
   }
   return out(200,{id:data.user.id,email,name,tier:warning?null:tier,expires_at:warning||!expiresAt?null:expiresAt.toISOString(),warning});
  }
  // Quản trị đặt mật khẩu mới cho một thành viên (không áp dụng cho chính tài khoản quản trị đang dùng).
  if(action==="set-member-password"){
   const id=String(b.id||"");
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return out(400,{error:"ID không hợp lệ."});
   const password=memberPassword(b.password);
   if(!password)return out(400,{error:"Mật khẩu cần 8–128 ký tự, không có khoảng trắng ở đầu hoặc cuối."});
   if(id.toLowerCase()===String(await adminUserId(req)).toLowerCase())return out(400,{error:"Đổi mật khẩu quản trị ở mục Đổi mật khẩu quản trị."});
   const {data,error}=await service.auth.admin.updateUserById(id,{password});
   if(error||!data?.user){
    if(error&&/password/i.test(error.message))return out(400,{error:"Mật khẩu chưa đạt yêu cầu bảo mật của hệ thống. Hãy dùng mật khẩu dài hơn, có chữ và số."});
    console.error("set-member-password",error?.message||"no user");
    return out(400,{error:"Chưa đặt được mật khẩu mới."});
   }
   return out(200,{id,email:data.user.email||"",name:String(data.user.user_metadata?.display_name||"")});
  }
  if(action==="confirm-member"){
   const id=String(b.id||"");
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return out(400,{error:"ID không hợp lệ."});
   const {error}=await service.auth.admin.updateUserById(id,{email_confirm:true});
   if(error)return out(400,{error:"Không xác nhận được email thành viên."});
   return out(200,{ok:true});
  }
  if(action==="admin-read"){
   const key=String(b.key||"");
   if(!/^published\/[A-Za-z0-9_-]{1,100}$/.test(key))return out(400,{error:"Khóa nội dung không hợp lệ."});
   return await readPart(req,b,key);
  }
  return out(400,{error:"Hành động không hợp lệ."});
 }catch(e){console.error("kf-guest-access error",e instanceof Error?e.message:"unknown");return out(503,{error:"Lỗi hệ thống. Vui lòng thử lại."});}
});

