import { BookingExperience } from '../../features/booking/experience'
export default async function Page({searchParams}: {searchParams: Promise<{seat?: string}>}) {
  return <BookingExperience startingSeat={(await searchParams).seat}/>
}
