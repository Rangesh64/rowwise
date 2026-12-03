import {createClient} from '@supabase/supabase-js'
import {supabase} from '../../lib/supabase'
import type {Hold,Receipt} from '../booking/inventory'
const key='rowwise.checkout.continuity'
type Saved={token:string;expiry:number;holdId:string;eventId:string}
export async function rememberGuest(hold:Hold,eventId:string){
  const session=(await supabase?.auth.getSession())?.data.session
  if(session?.user.is_anonymous)sessionStorage.setItem(key,JSON.stringify({token:session.access_token,expiry:Date.parse(hold.expiresAt),holdId:hold.id,eventId}))
}
export function priorGuest(eventId:string){
  const stored=sessionStorage.getItem(key)
  if(!stored||!supabase)return null
  let saved:Saved
  try{saved=JSON.parse(stored)}catch{sessionStorage.removeItem(key);return null}
  if(saved.expiry<=Date.now()){sessionStorage.removeItem(key);return null}
  if(saved.eventId!==eventId)return null
  const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{accessToken:async()=>saved.token})
  return {holdId:saved.holdId,client}
}
export async function savePass(receipt:Receipt){
  sessionStorage.removeItem(key)
  const account=(await supabase?.auth.getSession())?.data.session?.user
  if(account&&!account.is_anonymous){const id='rowwise.pass.'+account.id;sessionStorage.setItem(id,JSON.stringify([receipt,...JSON.parse(sessionStorage.getItem(id)??'[]')]))}
}
