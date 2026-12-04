'use client'
import {useEffect,useRef,type ReactNode} from 'react'
export function MapViewport({children,section,reset,reveal}:{children:ReactNode;section:string;reset:number;reveal?:{id:string}}){
  const box=useRef<HTMLDivElement>(null), content=useRef<HTMLDivElement>(null)
  const previousSection=useRef(section)
  useEffect(()=>{
    const host=box.current!, layer=content.current!
    let x=0,y=0,scale=1,dx=0,dy=0,frame=0,momentum=0,dragged=false
    const pointers=new Map<number,{x:number;y:number}>()
    if(previousSection.current!==section && host.clientWidth<560){scale=1.15;x=(host.clientWidth-layer.offsetWidth*scale)/2}
    previousSection.current=section
    let origin={x:0,y:0}
    const paint=()=>{
      x=Math.min(0,Math.max(Math.min(0,host.clientWidth-layer.offsetWidth*scale),x))
      y=Math.min(0,Math.max(Math.min(0,host.clientHeight-layer.offsetHeight*scale),y))
      layer.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')'
    }
    const queue=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(paint)}
    const metrics=()=>{
      const [a,b]=[...pointers.values()]
      return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,gap:Math.hypot(a.x-b.x,a.y-b.y)}:{...a,gap:0}
    }
    const down=(e:PointerEvent)=>{
      cancelAnimationFrame(momentum)
      if(!pointers.size){origin={x:e.clientX,y:e.clientY};dragged=false;dx=0;dy=0}
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
      if(pointers.size>1)dragged=true
    }
    const move=(e:PointerEvent)=>{
      if(!pointers.has(e.pointerId))return
      const old=metrics()
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
      const pos=metrics()
      if(!dragged && Math.hypot(pos.x-origin.x,pos.y-origin.y)<6)return
      dragged=true
      host.setPointerCapture(e.pointerId)
      dx=pos.x-old.x;dy=pos.y-old.y
      if(old.gap && pos.gap){
        const rect=host.getBoundingClientRect(),next=Math.min(2.5,Math.max(.75,scale*pos.gap/old.gap))
        x=old.x-rect.left-(old.x-rect.left-x)*next/scale
        y=old.y-rect.top-(old.y-rect.top-y)*next/scale
        scale=next
      }
      x+=dx;y+=dy;queue()
    }
    const up=(e:PointerEvent)=>{
      if(!pointers.delete(e.pointerId)||pointers.size||!dragged)return
      const glide=()=>{dx*=.84;dy*=.84;x+=dx;y+=dy;paint();if(Math.hypot(dx,dy)>.5)momentum=requestAnimationFrame(glide)}
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)momentum=requestAnimationFrame(glide)
    }
    const click=(e:MouseEvent)=>{if(dragged && e.detail){e.preventDefault();e.stopPropagation()}}
    const focus=(e:FocusEvent)=>{const node=e.target as HTMLElement;if(!node.matches(':focus-visible'))return
      const rect=node.getBoundingClientRect(),bounds=host.getBoundingClientRect()
      x+=Math.max(0,bounds.left-rect.left)-Math.max(0,rect.right-bounds.right)
      y+=Math.max(0,bounds.top-rect.top)-Math.max(0,rect.bottom-bounds.bottom);queue()}
    const observer=new ResizeObserver(queue);observer.observe(host)
    host.addEventListener('pointerdown',down);window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up)
    host.addEventListener('click',click,true);host.addEventListener('focusin',focus);paint()
    const target = reveal && document.getElementById('seat-'+reveal.id)
    if (target && host.contains(target)) {
      const rect = target.getBoundingClientRect(), bounds = host.getBoundingClientRect()
      x += bounds.left+bounds.width/2-rect.left-rect.width/2
      y += bounds.top+bounds.height/2-rect.top-rect.height/2
      paint()
    }
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(momentum);host.removeEventListener('pointerdown',down);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);host.removeEventListener('click',click,true);host.removeEventListener('focusin',focus)}
  },[section,reset,reveal])
  return <div ref={box} className="map-viewport"><div ref={content} className="map-layer">{children}</div></div>
}
