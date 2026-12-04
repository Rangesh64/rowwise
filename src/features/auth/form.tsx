'use client'
import {useState} from 'react'
import Link from 'next/link'
import {useRouter,useSearchParams} from 'next/navigation'
import {supabase} from '../../lib/supabase'
import {Header} from '../matchday/header'
import {startGoogle,callbackURL} from './google'
import {returnPath} from './redirect'
export function AuthForm({mode}:{mode:'login'|'signup'}){
 const router=useRouter(),query=useSearchParams()
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const next=returnPath(query.get('next'))
 async function submit(e:React.FormEvent){e.preventDefault();if(!supabase){setMessage('Account service is unavailable.');return}setBusy(true);setMessage('');const result=mode==='login'?await supabase.auth.signInWithPassword({email,password}):await supabase.auth.signUp({email,password,options:{emailRedirectTo:callbackURL(next)}});setBusy(false);if(result.error){setMessage(result.error.message);return}if(result.data.session)router.push(next);else setMessage('Check your email to finish creating your account.')}
 async function google(){setBusy(true);setMessage('');try{await startGoogle(next)}catch(error){setMessage(error instanceof TypeError?'Check your connection and try again.':error instanceof Error?error.message:'Please try email sign-in.')}finally{setBusy(false)}}
 return <main className="shell"><Header/><div className="auth-layout"><div><p className="eyebrow">YOUR ROWWISE ACCOUNT</p><h1>{mode==='login'?'Welcome back.':'Make every seat yours.'}</h1><p>Keep your bookings together across visits.</p></div><form onSubmit={submit} className="auth-form"><h2>{mode==='login'?'Sign in':'Create an account'}</h2><label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" minLength={6} autoComplete={mode==='login'?'current-password':'new-password'} required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary" disabled={busy}>{busy?'Working…':mode==='login'?'Sign in':'Sign up'}</button><button type="button" className="outline" disabled={busy} onClick={google}>Continue with Google</button>{(message||query.get('auth')==='retry')&&<p role="status">{message||'Your sign-in link expired or was cancelled. Please try again.'}</p>}<p>{mode==='login'?'New here?':'Already have an account?'} <Link href={`${mode==='login'?'/signup':'/login'}?next=${encodeURIComponent(next)}`}>{mode==='login'?'Create an account':'Sign in'}</Link></p></form></div></main>
}
