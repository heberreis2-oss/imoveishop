"use client";

import Image from "next/image";
import { Minus, Plus, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Point = { x: number; y: number };

export function FloorPlanGallery({ plans, title }: { plans: string[]; title: string }) {
  const [active, setActive] = useState<number | null>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, Point>());
  const lastDistance = useRef<number | null>(null);
  const lastCenter = useRef<Point | null>(null);

  const reset = () => { setScale(1); setOffset({ x: 0, y: 0 }); };
  const close = () => { setActive(null); reset(); };
  const zoom = (next: number) => {
    const limited = Math.min(5, Math.max(1, next));
    setScale(limited);
    if (limited === 1) setOffset({ x: 0, y: 0 });
  };

  useEffect(() => {
    if (active === null) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") { setActive(null); setScale(1); setOffset({ x: 0, y: 0 }); } };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = overflow; window.removeEventListener("keydown", onKeyDown); };
  }, [active]);

  const pointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };
  const pointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    const previous = pointers.current.get(event.pointerId)!;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointers.current.values()];
    if (points.length === 1 && scale > 1) {
      setOffset(current => ({ x: current.x + event.clientX - previous.x, y: current.y + event.clientY - previous.y }));
    } else if (points.length >= 2) {
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const center = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      if (lastDistance.current) zoom(scale * (distance / lastDistance.current));
      if (lastCenter.current && scale > 1) setOffset(current => ({ x: current.x + center.x - lastCenter.current!.x, y: current.y + center.y - lastCenter.current!.y }));
      lastDistance.current = distance;
      lastCenter.current = center;
    }
  };
  const pointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    lastDistance.current = null;
    lastCenter.current = null;
  };

  return <>
    <div className="floor-plans">{plans.map((plan, index) =>
      <button type="button" key={plan} onClick={() => { setActive(index); reset(); }} aria-label={`Ampliar planta ${index + 1}`}>
        <Image src={plan} alt={`Planta ${index + 1} de ${title}`} width={1400} height={1000} sizes="(max-width: 700px) 100vw, 800px" />
      </button>)}</div>
    {active !== null && <div className="plan-lightbox" role="dialog" aria-modal="true" aria-label={`Planta ampliada ${active + 1}`}>
      <div className="plan-lightbox-toolbar">
        <button type="button" onClick={() => zoom(scale - .5)} disabled={scale <= 1} aria-label="Reduzir zoom"><Minus /></button>
        <span>{Math.round(scale * 100)}%</span>
        <button type="button" onClick={() => zoom(scale + .5)} disabled={scale >= 5} aria-label="Aumentar zoom"><Plus /></button>
        <button type="button" onClick={reset} aria-label="Restaurar zoom"><RotateCcw /></button>
        <button type="button" onClick={close} aria-label="Fechar ampliação"><X /></button>
      </div>
      <div className="plan-lightbox-stage" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onWheel={event => { event.preventDefault(); zoom(scale + (event.deltaY < 0 ? .25 : -.25)); }}>
        <Image src={plans[active]} alt={`Planta ampliada ${active + 1} de ${title}`} width={2400} height={1800} priority draggable={false} style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})` }} />
      </div>
      <span className="plan-lightbox-help">Use os controles, a roda do mouse ou gestos para ampliar e mover.</span>
    </div>}
  </>;
}
