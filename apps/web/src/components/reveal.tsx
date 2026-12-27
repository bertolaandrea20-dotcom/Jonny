'use client';

import { ReactNode, useEffect, useRef } from 'react';

/** Entrata allo scorrere. Il contenuto nasce visibile: se lo script non parte, non manca nulla. */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || el.getBoundingClientRect().top < innerHeight) return;
    el.style.cssText = 'opacity:0;transform:translateY(28px)';
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      el.style.cssText = `transition:opacity .6s ${delay}ms,transform .6s cubic-bezier(.2,.7,.2,1) ${delay}ms`;
      io.disconnect();
    }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [delay]);
  return <div ref={ref} className={className}>{children}</div>;
}
