import {History} from '../../features/checkout/history'
export default async function Page({searchParams}:{searchParams:Promise<{ref?:string|string[]}>}){
  const {ref} = await searchParams
  return <History reference={typeof ref==='string' ? ref : undefined}/>
}
