import {notFound} from 'next/navigation'
import {getEvent} from '../../../features/discovery/catalog'
import {EventDetail} from '../../../features/discovery/pages'
export function generateStaticParams(){return []}
export default async function Page({params}:{params:Promise<{slug:string}>}){const event=getEvent((await params).slug);if(!event)notFound();return <EventDetail event={event}/>}
