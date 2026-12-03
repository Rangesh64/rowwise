'use client'
import {useEffect,useState,type ReactNode} from 'react'
import Link from 'next/link'
import {Header} from '../matchday/header'
import {supabase} from '../../lib/supabase'
export function OrganizerAccess({children}:{children:ReactNode}){
  const [access,setAccess]=useState(false)
  useEffect(()=>{
    if(sessionStorage.getItem('rowwise.studio.demo')==='active'){setAccess(true);return}
    let active=true
    supabase?.rpc('rowwise_organizer_events').then(({data})=>{if(active&&Array.isArray(data)&&data.length)setAccess(true)})
    return ()=>{active=false}
  },[])
  if(access)return children
  return <main className="shell"><Header/><section className="paper"><p className="eyebrow">For organizers</p><h1>Ticket release studio</h1><p className="intro">Schedule ticket waves, test prices and preview what buyers see as seats sell.</p><Link className="outline action" href="/login?next=%2Forganizer%2Fstudio">Organizer sign in</Link><button className="primary" onClick={()=>{sessionStorage.setItem('rowwise.studio.demo','active');setAccess(true)}}>Enter Demo Organizer Workspace</button><p className="catalog-note">The demo workspace runs in this tab. All sales are simulated.</p></section></main>
}
