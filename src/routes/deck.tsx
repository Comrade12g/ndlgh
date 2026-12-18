import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, LayoutGrid, Maximize } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScaledSlide } from "@/components/deck/ScaledSlide";
import { SLIDES, SlideView } from "@/components/deck/slides";

const TITLE = "Pitch Deck | NDL Cargo & NDL Courier Ghana";
const DESC =
  "Investor presentation for NDL: China to Ghana freight and the Ghana Courier Connect next-day intercity parcel network.";

export const Route = createFileRoute("/deck")({
  validateSearch: (search: Record<string, unknown>): { slide?: number; print?: boolean } => {
    const out: { slide?: number; print?: boolean } = {};
    const n = Number(search["slide"]);
    if (Number.isFinite(n) && n >= 1) out.slide = Math.floor(n);
    const p = search["print"];
    if (p === true || p === 1 || p === "1" || p === "true") out.print = true;
    return out;
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DeckPage,
});

function DeckPage() {
  const { slide, print } = Route.useSearch();
  if (print) return <PrintView />;
  return <Viewer slide={slide ?? 1} />;
}

function Viewer({ slide }: { slide: number }) {
  const navigate = Route.useNavigate();
  const total = SLIDES.length;
  const index = Math.min(Math.max(slide, 1), total) - 1;
  const [grid, setGrid] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  const go = useCallback(
    (i: number) => {
      const next = Math.min(Math.max(i, 0), total - 1);
      void navigate({ to: ".", search: (prev) => ({ ...prev, slide: next + 1 }), replace: true });
    },
    [navigate, total],
  );

  const present = useCallback(() => {
    void stageRef.current?.requestFullscreen?.();
  }, []);

  useEffect(() => {
    const onFs = () => setPresenting(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        go(index + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go(index - 1);
      } else if (e.key === "Home") go(0);
      else if (e.key === "End") go(total - 1);
      else if (e.key === "g" || e.key === "G") setGrid((v) => !v);
      else if (e.key === "f" || e.key === "F") present();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, total, present]);

  useEffect(() => {
    document.title = `${index + 1}/${total} — ${SLIDES[index]?.title ?? "Pitch deck"}`;
  }, [index, total]);

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-card px-3 py-2">
        <Link to="/" className="font-display text-sm font-extrabold text-brand-navy">
          NDL <span className="text-brand-orange">Pitch Deck</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setGrid((v) => !v)} aria-pressed={grid}>
            <LayoutGrid className="h-4 w-4" /> All slides
          </Button>
          <Button variant="outline" size="sm" onClick={present}>
            <Maximize className="h-4 w-4" /> Present
          </Button>
          <Button asChild size="sm">
            <Link to="/deck" search={{ print: true }} target="_blank">
              <Download className="h-4 w-4" /> Download PDF
            </Link>
          </Button>
        </div>
      </header>

      <div
        ref={stageRef}
        className={`relative min-h-0 flex-1 ${presenting ? "bg-foreground" : "bg-muted p-3 sm:p-6"}`}
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          const end = e.changedTouches[0]?.clientX;
          touchX.current = null;
          if (start === null || end === undefined || grid) return;
          if (end - start < -50) go(index + 1);
          else if (end - start > 50) go(index - 1);
        }}
      >
        {grid ? (
          <div className="absolute inset-0 overflow-auto bg-background p-4">
            <ol className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {SLIDES.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      go(i);
                      setGrid(false);
                    }}
                    className={`block w-full overflow-hidden rounded-lg border-2 text-left ${
                      i === index ? "border-brand-orange" : "border-border"
                    }`}
                    aria-label={`Go to slide ${i + 1}: ${s.title}`}
                  >
                    <ScaledSlide className="aspect-video w-full">
                      <SlideView index={i} />
                    </ScaledSlide>
                  </button>
                  <div className="mt-1 truncate text-xs text-muted-foreground">
                    {i + 1}. {s.title}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <ScaledSlide className="h-full w-full">
            <div className={presenting ? "" : "overflow-hidden rounded-xl shadow-lg"} data-testid="current-slide">
              <SlideView index={index} />
            </div>
          </ScaledSlide>
        )}
      </div>

      <footer className="flex items-center justify-center gap-3 border-t bg-card px-3 py-2">
        <Button variant="outline" size="sm" onClick={() => go(index - 1)} disabled={index === 0}>
          <ChevronLeft className="h-4 w-4" /> Previous
        </Button>
        <span className="min-w-16 text-center text-sm tabular-nums text-muted-foreground" data-testid="slide-counter">
          {index + 1} / {total}
        </span>
        <Button variant="outline" size="sm" onClick={() => go(index + 1)} disabled={index === total - 1}>
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </footer>
    </div>
  );
}

/** All slides stacked, one per page; opens the browser's print window for "Save as PDF". */
function PrintView() {
  useEffect(() => {
    let cancelled = false;
    const imagesReady = Promise.all(
      Array.from(document.images).map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.addEventListener("load", () => resolve(), { once: true });
              img.addEventListener("error", () => resolve(), { once: true });
            }),
      ),
    );
    void Promise.all([document.fonts.ready, imagesReady]).then(() => {
      if (!cancelled) window.print();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="bg-card">
      <style>{"@page { size: 1920px 1080px; margin: 0 } @media print { html, body { margin: 0 } }"}</style>
      <div className="deck-no-print flex flex-wrap items-center justify-between gap-3 border-b bg-background px-4 py-3 text-sm">
        <span>
          In the print window, choose <strong>Save as PDF</strong>.
        </span>
        <Button asChild variant="outline" size="sm">
          <Link to="/deck">Back to the deck</Link>
        </Button>
      </div>
      {SLIDES.map((s, i) => (
        <div key={s.id} className="deck-print-page">
          <SlideView index={i} />
        </div>
      ))}
    </div>
  );
}
