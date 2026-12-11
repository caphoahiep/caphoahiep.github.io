import {CONFIG} from './config.js';
const root=CONFIG.url.replace(/\/$/,'');
let session=null, refreshPromise=null;
try{session=JSON.parse(sessionStorage.getItem('kpi_session')||'null')}catch{}
export const configured=()=>!root.includes('YOUR_PROJECT_REF')&&!CONFIG.key.includes('YOUR_');
function save(s){session=s?.access_token?{access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at||Math.floor(Date.now()/1000)+(s.expires_in||3600)}:null;if(session)sessionStorage.setItem('kpi_session',JSON.stringify(session));else sessionStorage.removeItem('kpi_session');return session;}
async function request(path,{method='GET',body,token,auth=true}={}){if(!configured())throw Error('Chưa cấu hình Supabase (assets/config.js).');const headers={apikey:CONFIG.key,'Content-Type':'application/json'};if(token||auth&&session)headers.Authorization='Bearer '+(token||session.access_token);const res=await fetch(root+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});const raw=await res.text();let data;try{data=raw?JSON.parse(raw):null}catch{data=null}if(!res.ok)throw Error(data?.message||data?.msg||data?.error_description||data?.error||`HTTP ${res.status}`);return data;}
async function ensure(){if(!session)throw Error('Vui lòng đăng nhập.');if(session.expires_at>Date.now()/1000+45)return;if(!refreshPromise)refreshPromise=request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token},auth:false}).then(save).catch(e=>{save(null);throw e}).finally(()=>refreshPromise=null);await refreshPromise;}
export const hasSession=()=>!!session;
export async function login(email,password){return save(await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password},auth:false}));}
export async function logout(){try{if(session)await request('/auth/v1/logout?scope=local',{method:'POST'})}finally{save(null)}}
export async function rpc(name,args={}){await ensure();return request('/rest/v1/rpc/'+name,{method:'POST',body:args})}
export async function edge(name,body){await ensure();return request('/functions/v1/'+name,{method:'POST',body})}
export async function user(){await ensure();return request('/auth/v1/user')}
export async function enroll(){await ensure();return request('/auth/v1/factors',{method:'POST',body:{factor_type:'totp',friendly_name:'SMART KPI'}})}
export async function verify(factorId,code){await ensure();const c=await request(`/auth/v1/factors/${factorId}/challenge`,{method:'POST',body:{}});return save(await request(`/auth/v1/factors/${factorId}/verify`,{method:'POST',body:{challenge_id:c.id,code}}));}
export async function changePassword(password){await ensure();return request('/auth/v1/user',{method:'PUT',body:{password}})}
