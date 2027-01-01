"use client";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, Images, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function PropertyGallery({photos,title,sharePath}:{photos:string[];title:string;sharePath?:string}) {
  const pathname=usePathname();
  const [active,setActive]=useState<number|null>(null);
  const touchX=useRef<number|null>(null);
  const shown=photos.length?photos:["/images/property-placeholder.svg"];
  const previous=()=>setActive(current=>current===null?null:(current-1+shown.length)%shown.length);
  const next=()=>setActive(current=>current===null?null:(current+1)%shown.length);
  useEffect(()=>{if(active===null)return;const key=(event:KeyboardEvent)=>{if(event.key==="Escape")setActive(null);if(event.key==="ArrowLeft")setActive(current=>current===null?null:(current-1+shown.length)%shown.length);if(event.key==="ArrowRight")setActive(current=>current===null?null:(current+1)%shown.length);};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);},[active,shown.length]);
  const publicSharePath=sharePath??(pathname.startsWith("/imoveis/")?pathname:undefined);
  async function share(){if(!publicSharePath)return;const url=new URL(publicSharePath,window.location.origin).toString();if(navigator.share)await navigator.share({title,url});else await navigator.clipboard.writeText(url)}
  return <><div className="detail-gallery">{shown.slice(0,3).map((photo,i)=><button key={photo} className={i===0?"gallery-main":""} onClick={()=>photos.length&&setActive(i)} aria-label={photos.length?`Ampliar foto ${i+1}`:"Imóvel sem fotografias cadastradas"}><Image src={photo} alt={photos.length?`${title}, fotografia ${i+1}`:`${title}, sem fotografia cadastrada`} fill sizes={i===0?"66vw":"33vw"} preload={i===0} fetchPriority={i===0?"high":"auto"}/></button>)}<div className="gallery-tools">{publicSharePath&&<button type="button" className="gallery-share" onClick={share}><Share2/>Compartilhar</button>}{photos.length>0&&<button type="button" className="gallery-all" onClick={()=>setActive(0)}><Images/>Ver todas as fotos <span>({photos.length})</span></button>}</div></div>{active!==null&&<div className="lightbox" role="dialog" aria-modal="true" aria-label="Fotografia ampliada" onTouchStart={e=>touchX.current=e.touches[0].clientX} onTouchEnd={e=>{if(touchX.current===null)return;const delta=e.changedTouches[0].clientX-touchX.current;if(Math.abs(delta)>40)(delta>0?previous:next)();touchX.current=null}}><button className="lightbox-close" onClick={()=>setActive(null)} aria-label="Fechar"><X/></button>{shown.length>1&&<><button className="lightbox-nav previous" onClick={previous} aria-label="Fotografia anterior"><ChevronLeft/></button><button className="lightbox-nav next" onClick={next} aria-label="Próxima fotografia"><ChevronRight/></button></>}<Image src={shown[active]} alt={`${title}, fotografia ampliada ${active+1}`} fill sizes="100vw" priority/><span className="lightbox-counter">{active+1} / {shown.length}</span></div>}</>;
}
