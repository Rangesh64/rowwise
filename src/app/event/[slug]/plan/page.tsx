import {notFound} from 'next/navigation'
import {getEvent} from '../../../../features/discovery/catalog'
import {Plan} from '../../../../features/concierge/plan'
export default async function Page({params}:{params:Promise<{slug:string}>}){const event=getEvent((await params).slug);if(!event)notFound();return <Plan event={event}/>}
