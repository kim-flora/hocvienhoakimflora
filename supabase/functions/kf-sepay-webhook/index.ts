// Nhận thông báo tiền vào từ SePay và kích hoạt thành viên.
// SePay gửi header "Authorization: Apikey <khóa>"; khóa lưu ở secret KF_SEPAY_API_KEY.
import { createClient } from "npm:@supabase/supabase-js@2";
const url=Deno.env.get("SUPABASE_URL")!;
const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const apiKey=Deno.env.get("KF_SEPAY_API_KEY")||"";
const service=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
const enc=new TextEncoder();
const json=(code:number,value:unknown)=>new Response(JSON.stringify(value),{status:code,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
function equal(a:string,b:string){const x=enc.encode(a),y=enc.encode(b);let diff=x.length^y.length;for(let i=0;i<Math.max(x.length,y.length);i++)diff|=(x[i]||0)^(y[i]||0);return diff===0;}
Deno.serve(async req=>{
 if(req.method!=="POST")return json(405,{success:false});
 if(apiKey.length<24)return json(503,{success:false,error:"Webhook chưa được cấu hình"});
 const header=req.headers.get("Authorization")||"";
 const given=header.replace(/^Apikey\s+/i,"").trim();
 if(!/^Apikey\s+/i.test(header)||!equal(given,apiKey))return json(401,{success:false});
 const body=await req.json().catch(()=>null);
 if(!body||typeof body!=="object"||body.id===undefined||body.id===null)return json(400,{success:false});
 const p={
  id:String(body.id).slice(0,64),
  gateway:String(body.gateway??"").slice(0,64),
  transactionDate:String(body.transactionDate??"").slice(0,40),
  accountNumber:String(body.accountNumber??"").slice(0,40),
  code:body.code==null?"":String(body.code).slice(0,64),
  content:String(body.content??"").slice(0,500),
  description:String(body.description??"").slice(0,500),
  transferType:String(body.transferType??"").slice(0,8),
  transferAmount:Number.isFinite(Number(body.transferAmount))?Math.trunc(Number(body.transferAmount)):0,
  referenceCode:String(body.referenceCode??"").slice(0,64)
 };
 const {data,error}=await service.rpc("kf_billing_apply_sepay",{p});
 if(error){console.error("kf-sepay-webhook",error.message);return json(500,{success:false});}
 return json(200,{success:true,status:data?.status});
});
