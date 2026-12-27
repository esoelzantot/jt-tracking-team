"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useI18n, type DictKey } from "@/lib/i18n";
import { cn, fmt } from "@/lib/utils";

/*
 * Pieces of the loading screens. They are plain CSS, with no animation library: these screens are part of
 * the first HTML the browser gets, so they have to move before any script has run.
 */

/** A placeholder for a piece of text, a button or a picture. Size and shape come from `className`. */
export function Bone({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span className={cn("bone", className)} style={style} />;
}

/** The outline of a person, until we know whose picture belongs here. */
export function PersonBone({ size, className }: { size: number; className?: string }) {
  return (
    <span className={cn("bone relative shrink-0 overflow-hidden rounded-full", className)} style={{ width: size, height: size }}>
      <span className="absolute left-1/2 top-[20%] size-[34%] -translate-x-1/2 rounded-full bg-white/85" />
      <span className="absolute left-1/2 top-[62%] size-[72%] -translate-x-1/2 rounded-full bg-white/85" />
    </span>
  );
}

/** A counter whose digits keep rolling until the real number arrives. */
export function RollingNumber({ digits, className }: { digits: number; className?: string }) {
  const { lang } = useI18n();
  return (
    <span dir="ltr" className={cn("roll-window inline-flex", className)}>
      {Array.from({ length: digits }, (_, i) => (
        <span key={i} className="roll" style={{ animationDuration: `${1.7 - i * 0.35}s`, animationDelay: `${i * -0.6}s` }}>
          {Array.from({ length: 11 }, (_, n) => (
            <span key={n}>{fmt(n % 10, lang)}</span>
          ))}
        </span>
      ))}
    </span>
  );
}

/** A bar that fills up and empties, in the place of a chart bar. */
export function FillingBar({ index, size, className }: { index: number; size: number; className?: string }) {
  return (
    <span className={cn("block overflow-hidden rounded-full", className)}>
      <span
        className="load-fill block h-full rounded-full bg-linear-to-r from-jt to-pinky"
        style={{ width: `${size}%`, animationDelay: `${index * 0.12}s` }}
      />
    </span>
  );
}

const SLOW_AFTER = 8000;

/** The rabbit on its way with the data. It floats, so nothing on the page moves when it leaves. */
function Courier({ label }: { label: DictKey }) {
  const { t } = useI18n();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="courier pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-4 md:bottom-6">
      <div className="flex items-end gap-3 rounded-full bg-surface py-2 pe-6 ps-5 shadow-[var(--shadow-lift)] ring-1 ring-line">
        <span aria-hidden className="relative block h-11 w-16 shrink-0">
          <Image src="/brand/rabbit.png" alt="" width={311} height={413} priority className="courier-hop absolute bottom-1 left-1/2 -ms-5 h-auto w-10 max-w-none" />
          <span className="courier-road absolute inset-x-0 bottom-0 h-[3px]" />
        </span>
        <span role="status" className="pb-1.5 text-sm font-bold text-ink">
          {t(slow ? "loadSlow" : label)}
        </span>
      </div>
    </div>
  );
}

/** Wraps the placeholder of one area: a beam of light scans all of it at once, like a parcel scanner. */
export function LoadingArea({ label, className, children }: { label: DictKey; className?: string; children: ReactNode }) {
  return (
    <div aria-busy="true">
      <div aria-hidden className={cn("relative", className)}>
        {children}
        <div className="scan" />
      </div>
      <Courier label={label} />
    </div>
  );
}
