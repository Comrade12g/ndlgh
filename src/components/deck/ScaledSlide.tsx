import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/** Renders a 1920×1080 slide scaled to fit whatever box it is placed in. */
export function ScaledSlide({ children, className = "" }: { children: ReactNode; className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setScale(Math.min(r.width / 1920, r.height / 1080));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const style = {
    "--scale": String(scale ?? 0.2),
    visibility: scale === null ? "hidden" : "visible",
  } as CSSProperties;

  return (
    <div ref={boxRef} className={`relative overflow-hidden ${className}`}>
      <div className="slide-wrapper" style={style}>
        {children}
      </div>
    </div>
  );
}
