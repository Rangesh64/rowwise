import {notFound} from 'next/navigation'
import {BookingExperience} from '../../../../features/booking/experience'
import {getEvent} from '../../../../features/discovery/catalog'
export default async function Page({params}:{params:Promise<{slug:string}>}){const event=getEvent((await params).slug);if(!event)notFound();return <BookingExperience event={event}/>}
