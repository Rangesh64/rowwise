import {notFound} from 'next/navigation'
import {EventListing} from '../../features/discovery/pages'
import type {Category} from '../../features/discovery/catalog'
export function generateStaticParams(){return ['cricket','football','movies','comedy'].map(category=>({category}))}
export default async function Page({params}:{params:Promise<{category:string}>}){const {category}=await params;if(!['cricket','football','movies','comedy'].includes(category))notFound();return <EventListing category={category as Category}/>}
