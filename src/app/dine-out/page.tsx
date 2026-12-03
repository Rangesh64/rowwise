import Link from 'next/link'
import {Header} from '../../features/matchday/header'
export default function Page(){return <main className="shell discovery"><Header/><section className="discovery-hero"><p className="eyebrow">ROWWISE / DINE OUT</p><h1>Before the lights go down.</h1><p>Build your evening around an event. Restaurant availability and live travel times are not connected in this demo.</p><Link className="primary action" href="/">Explore events</Link></section></main>}
