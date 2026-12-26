"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { pageList } from "@/lib/seized";
import { cn, fmt } from "@/lib/utils";

export function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (n: number) => void }) {
  const { t, lang, dir } = useI18n();
  if (pages < 2) return null;
  const [Prev, Next] = dir === "rtl" ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];
  const step = "btn bg-surface !px-3 text-ink-2 ring-1 ring-line hover:text-ink";
  return (
    <nav aria-label={t("sz_pages")} className="flex items-center justify-center gap-1.5 pt-2">
      <button onClick={() => onPage(page - 1)} disabled={page === 1} className={step} aria-label={t("sz_prev")}>
        <Prev className="size-4" />
        <span className="hidden sm:inline">{t("sz_prev")}</span>
      </button>
      {pageList(page, pages).map((n, i) =>
        n === null ? (
          <span key={`gap-${i}`} aria-hidden className="px-0.5 font-bold text-ink-2">
            …
          </span>
        ) : (
          <button
            key={n}
            onClick={() => onPage(n)}
            aria-current={n === page ? "page" : undefined}
            aria-label={`${t("sz_page")} ${fmt(n, lang)}`}
            className={cn("btn size-10 !p-0", n === page ? "btn-primary" : "text-ink-2 hover:bg-surface hover:text-ink")}
          >
            {fmt(n, lang)}
          </button>
        ),
      )}
      <button onClick={() => onPage(page + 1)} disabled={page === pages} className={step} aria-label={t("sz_next")}>
        <span className="hidden sm:inline">{t("sz_next")}</span>
        <Next className="size-4" />
      </button>
    </nav>
  );
}
