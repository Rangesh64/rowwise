import {notFound} from 'next/navigation'
import {getVenue} from '../../../features/discovery/catalog'
import {VenueDetail} from '../../../features/discovery/pages'
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;if(!getVenue(slug))notFound();return <VenueDetail slug={slug}/>}
