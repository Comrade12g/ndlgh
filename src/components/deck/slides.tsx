import { createContext, useContext, type ReactNode } from "react";
import logoAsset from "@/assets/ndl-logo.png.asset.json";

export const DECK_SITE = "ndl.sustainagh.com";
export const DECK_SITE_URL = "https://ndl.sustainagh.com";

const SlideMeta = createContext<{ n: number; total: number }>({ n: 1, total: 1 });

/** Marks a figure the owner still has to supply. Never replace with a guess. */
function Confirm({ children }: { children: ReactNode }) {
  return <span className="slide-confirm">[CONFIRM: {children}]</span>;
}

function Frame({
  kicker,
  title,
  dark = false,
  children,
}: {
  kicker?: string;
  title?: string;
  dark?: boolean;
  children: ReactNode;
}) {
  const { n, total } = useContext(SlideMeta);
  return (
    <div className={`slide-content flex flex-col ${dark ? "slide-dark" : ""}`}>
      <div className="h-3 w-full shrink-0 bg-brand-orange" />
      {(kicker || title) && (
        <header className="shrink-0 px-24 pt-16">
          {kicker && <div className="slide-kicker">{kicker}</div>}
          {title && <h2 className="slide-title mt-5 max-w-[1560px]">{title}</h2>}
        </header>
      )}
      <div className="min-h-0 flex-1 px-24 pt-12">{children}</div>
      <footer className="slide-footer slide-soft flex shrink-0 items-center justify-between px-24 pb-12">
        <div className="flex items-center gap-5">
          <span className="slide-logo-chip">
            <img src={logoAsset.url} alt="NDL logo" width={40} height={40} className="h-10 w-10 object-contain" />
          </span>
          <span>NDL Cargo · NDL Courier</span>
        </div>
        <div className="flex items-center gap-10">
          <span>{DECK_SITE}</span>
          <span className="slide-page">
            {n} / {total}
          </span>
        </div>
      </footer>
    </div>
  );
}

function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`slide-panel p-10 ${className}`}>{children}</div>;
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="slide-body mt-8 space-y-6">
      {items.map((t) => (
        <li key={t} className="flex gap-5">
          <span className="mt-4 h-3 w-3 shrink-0 rounded-full bg-brand-orange" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

function StatCard({ label, value, unit, note }: { label: string; value: string; unit?: string; note: string }) {
  return (
    <Panel className="flex min-h-[380px] flex-col justify-between">
      <div className="slide-kicker">{label}</div>
      <div className="flex items-baseline gap-3">
        <span className="slide-stat">{value}</span>
        {unit && <span className="slide-body-lg slide-soft">{unit}</span>}
      </div>
      <p className="slide-body slide-soft">{note}</p>
    </Panel>
  );
}

/* ── Slides ─────────────────────────────────────────────────────────── */

function TitleSlide() {
  return (
    <Frame dark>
      <div className="flex h-full flex-col justify-center">
        <div className="slide-kicker">Investor presentation</div>
        <h1 className="slide-title-lg mt-8 max-w-[1500px]">
          From a factory in China to a doorstep in <span className="slide-accent">Ghana.</span>
        </h1>
        <p className="slide-body-lg slide-soft mt-10 max-w-[1300px]">
          NDL Cargo and NDL Courier (Ghana Courier Connect): one tracked logistics network for Ghana&apos;s traders.
        </p>
        <div className="slide-body mt-14 flex gap-10">
          <a href={DECK_SITE_URL} className="font-semibold underline underline-offset-8">
            {DECK_SITE}
          </a>
          <a href="https://www.ndlgh.com" className="slide-soft">
            www.ndlgh.com
          </a>
        </div>
      </div>
    </Frame>
  );
}

function ProblemSlide() {
  return (
    <Frame kicker="The problem" title="Importing and delivering in Ghana is still a gamble.">
      <div className="grid grid-cols-2 gap-10">
        <Panel className="min-h-[520px]">
          <h3 className="slide-subtitle">Getting goods from China</h3>
          <Bullets
            items={[
              "Prices are unclear until the cargo lands.",
              "Parcels go missing between supplier and warehouse.",
              "Paying suppliers and clearing customs is hard for small traders.",
            ]}
          />
        </Panel>
        <Panel className="min-h-[520px]">
          <h3 className="slide-subtitle">Moving parcels inside Ghana</h3>
          <Bullets
            items={[
              "Little or no tracking between cities.",
              "Parcels are handed over without proof.",
              "Surprise fees appear at collection.",
            ]}
          />
        </Panel>
      </div>
    </Frame>
  );
}

const CHAIN = [
  { n: "01", t: "Buy", d: "Sourcing help and supplier payments in China." },
  { n: "02", t: "Ship", d: "Sea or air to Ghana under each customer's own shipping mark." },
  { n: "03", t: "Clear", d: "Customs clearing included for shared-container cargo." },
  { n: "04", t: "Deliver", d: "Next-day intercity courier, released by one-time code." },
];

function SolutionSlide() {
  return (
    <Frame kicker="The solution" title="One network, from supplier to final collection.">
      <div className="grid grid-cols-4 gap-8">
        {CHAIN.map((s) => (
          <Panel key={s.n} className="min-h-[400px]">
            <div className="slide-num">{s.n}</div>
            <h3 className="slide-subtitle mt-8">{s.t}</h3>
            <p className="slide-body slide-soft mt-5">{s.d}</p>
          </Panel>
        ))}
      </div>
      <p className="slide-body mt-12">
        <strong>NDL Cargo</strong> runs steps 1 to 3 today. <strong>NDL Courier</strong> adds step 4.
      </p>
    </Frame>
  );
}

function CargoSlide() {
  return (
    <Frame kicker="NDL Cargo · operating" title="Clear prices from China to Ghana.">
      <div className="grid grid-cols-3 gap-8">
        <StatCard label="Sea freight" value="$230" unit="per CBM" note="35–45 days. Customs clearing included." />
        <StatCard label="Air cargo" value="$20" unit="per kg" note="10–14 days. Special goods $25 per kg." />
        <StatCard label="Express air" value="$30" unit="per kg" note="5–7 days. Special goods $35 per kg." />
      </div>
      <p className="slide-body slide-soft mt-10 max-w-[1500px]">
        Also: supplier payments to China, sourcing, import training and full-container bookings with in-house clearing.
      </p>
    </Frame>
  );
}

function CourierSlide() {
  return (
    <Frame kicker="NDL Courier · the plan (Ghana Courier Connect)" title="Next-day parcels between Ghana's cities.">
      <div className="grid grid-cols-3 gap-8">
        <StatCard label="Economy" value="GHS 55" note="Two-day collection in the destination city." />
        <StatCard label="Next day" value="GHS 65" note="Drop by 12pm, collect tomorrow." />
        <StatCard label="Same day" value="GHS 100" note="Drop by 10am, collect by 6pm." />
      </div>
      <p className="slide-body slide-soft mt-10 max-w-[1560px]">
        Route prices up to 1 kg run from GHS 30 (Accra to Tema) to GHS 120 (Accra to Tamale). Door pickup adds GHS 20.
      </p>
    </Frame>
  );
}

const STEPS = [
  { n: "01", t: "Drop or pickup", d: "At the Accra hub before 12pm, or booked from the door." },
  { n: "02", t: "Weigh and label", d: "Photographed, labelled, tracking sent on WhatsApp." },
  { n: "03", t: "Intercity run", d: "Daily 2pm departure with a signed manifest." },
  { n: "04", t: "Arrives at point", d: "Recipient gets a one-time code on WhatsApp." },
  { n: "05", t: "Code collection", d: "Released against the code, with photo proof." },
];

function HowSlide() {
  return (
    <Frame kicker="How the courier works" title="Every parcel is tracked and released by code.">
      <div className="grid grid-cols-5 gap-6">
        {STEPS.map((s) => (
          <Panel key={s.n} className="min-h-[440px] !p-8">
            <div className="slide-num">{s.n}</div>
            <h3 className="slide-body-lg mt-8 font-bold">{s.t}</h3>
            <p className="slide-caption slide-soft mt-5">{s.d}</p>
          </Panel>
        ))}
      </div>
    </Frame>
  );
}

const CITIES = [
  "Accra", "Kumasi", "Tamale", "Takoradi", "Tema", "Ashaiman",
  "Kasoa", "Sunyani", "Cape Coast", "Obuasi", "Koforidua",
];

function NetworkSlide() {
  return (
    <Frame kicker="Planned network" title="An Accra hub and ten city collection points.">
      <div className="grid grid-cols-[560px_1fr] gap-10">
        <Panel className="flex min-h-[500px] flex-col justify-between">
          <div>
            <div className="slide-stat">11</div>
            <p className="slide-body slide-soft mt-3">cities in the full network</p>
          </div>
          <div>
            <div className="slide-stat slide-accent">5</div>
            <p className="slide-body slide-soft mt-3">cities in the Phase 1 launch</p>
          </div>
        </Panel>
        <Panel className="min-h-[500px]">
          <div className="slide-kicker">Cities</div>
          <div className="mt-8 flex flex-wrap gap-4">
            {CITIES.map((c, i) => (
              <span
                key={c}
                className={`slide-body rounded-full border-2 px-7 py-3 font-semibold ${
                  i === 0 ? "border-brand-orange bg-brand-orange text-primary-foreground" : "slide-rule"
                }`}
              >
                {c}
                {i === 0 ? " · main hub" : ""}
              </span>
            ))}
          </div>
        </Panel>
      </div>
    </Frame>
  );
}

const TECH = [
  { t: "Customer portal", d: "Personal China warehouse addresses, live cargo status, invoices and receipts." },
  { t: "Supplier tracking", d: "Every parcel is logged by the supplier's tracking number. Duplicates are blocked." },
  { t: "Billing and documents", d: "USD invoices per container, packing lists and customs manifests." },
  { t: "Courier tools", d: "WhatsApp updates, one-time code release, merchant dashboard and API." },
];

function TechSlide() {
  return (
    <Frame kicker="Technology" title="Built on our own operating system.">
      <div className="grid grid-cols-2 gap-8">
        {TECH.map((x) => (
          <Panel key={x.t} className="min-h-[250px]">
            <h3 className="slide-subtitle">{x.t}</h3>
            <p className="slide-body slide-soft mt-5">{x.d}</p>
          </Panel>
        ))}
      </div>
    </Frame>
  );
}

const TARGETS = [
  { v: "GHS 65", l: "starting price per parcel" },
  { v: "35%", l: "gross margin per shipment" },
  { v: "16", l: "parcels a day to break even" },
];

function ModelSlide() {
  return (
    <Frame kicker="Business model" title="How the network earns.">
      <div className="grid grid-cols-2 gap-10">
        <Panel className="min-h-[540px]">
          <h3 className="slide-subtitle">NDL Cargo</h3>
          <Bullets
            items={[
              "Freight charged per CBM by sea and per kg by air.",
              "Sourcing, supplier payments and import training.",
              "Sales partners earn $5 per CBM they bring in.",
            ]}
          />
        </Panel>
        <Panel className="min-h-[540px]">
          <h3 className="slide-subtitle">NDL Courier · plan targets</h3>
          <div className="mt-8 space-y-8">
            {TARGETS.map((x) => (
              <div key={x.l} className="grid grid-cols-[300px_1fr] items-center gap-6">
                <span className="slide-stat-sm slide-accent">{x.v}</span>
                <span className="slide-body slide-soft">{x.l}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </Frame>
  );
}

const SDGS = [
  { n: 8, t: "Decent work and growth", d: "Small traders get the same sea rate as big importers." },
  { n: 5, t: "Gender equality", d: "Plain-language import guidance for women-led market businesses." },
  { n: 12, t: "Responsible consumption", d: "Shared containers mean fewer half-empty shipments." },
  { n: 9, t: "Innovation and infrastructure", d: "Tracking and digital invoices bring transparency to trade." },
];

function ImpactSlide() {
  return (
    <Frame kicker="Impact · UN Sustainable Development Goals" title="Trade that lifts communities.">
      <div className="grid grid-cols-2 gap-8">
        {SDGS.map((g) => (
          <Panel key={g.n} className="flex min-h-[250px] gap-8">
            <div className="flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand-orange text-primary-foreground">
              <span className="slide-chrome font-semibold">SDG</span>
              <span className="slide-stat-sm">{g.n}</span>
            </div>
            <div>
              <h3 className="slide-body-lg font-bold">{g.t}</h3>
              <p className="slide-body slide-soft mt-3">{g.d}</p>
            </div>
          </Panel>
        ))}
      </div>
    </Frame>
  );
}

function TractionSlide() {
  return (
    <Frame kicker="Traction and market" title="Where we are today.">
      <div className="grid grid-cols-3 gap-8">
        <Panel className="min-h-[260px]">
          <div className="slide-kicker">Customers</div>
          <p className="slide-body mt-8">
            <Confirm>registered customers</Confirm>
          </p>
        </Panel>
        <Panel className="min-h-[260px]">
          <div className="slide-kicker">Volume shipped</div>
          <p className="slide-body mt-8">
            <Confirm>containers and CBM</Confirm>
          </p>
        </Panel>
        <Panel className="min-h-[260px]">
          <div className="slide-kicker">Market size</div>
          <p className="slide-body mt-8">
            <Confirm>figure and source</Confirm>
          </p>
        </Panel>
      </div>
      <Bullets
        items={[
          "NDL Cargo is operating, with its customer portal live at www.ndlgh.com.",
          "NDL Courier's booking, tracking and merchant platform is built.",
        ]}
      />
      <p className="slide-body mt-6">
        Courier launch date: <Confirm>date</Confirm>
      </p>
    </Frame>
  );
}

function AskSlide() {
  return (
    <Frame dark>
      <div className="flex h-full flex-col justify-center">
        <div className="slide-kicker">The ask</div>
        <h2 className="slide-title-lg mt-8 max-w-[1500px]">
          Help us build Ghana&apos;s <span className="slide-accent">trade backbone.</span>
        </h2>
        <div className="mt-12 grid grid-cols-2 gap-10">
          <Panel>
            <div className="slide-kicker">Pre-seed round</div>
            <p className="slide-body mt-6">
              Raising <Confirm>amount</Confirm>
            </p>
            <p className="slide-body mt-5">
              Use of funds <Confirm>breakdown</Confirm>
            </p>
          </Panel>
          <Panel>
            <div className="slide-kicker">Contact</div>
            <p className="slide-body-lg mt-6 font-bold">Cephas Quartey</p>
            <p className="slide-body slide-soft mt-3">cephas@sustainagh.com · +233 50 022 9352</p>
            <a href={DECK_SITE_URL} className="slide-body mt-3 block font-semibold underline underline-offset-8">
              {DECK_SITE}
            </a>
          </Panel>
        </div>
      </div>
    </Frame>
  );
}

/** Central slide registry: add, remove or reorder slides here. */
export const SLIDES: { id: string; title: string; Component: () => ReactNode }[] = [
  { id: "title", title: "NDL Cargo and NDL Courier", Component: TitleSlide },
  { id: "problem", title: "The problem", Component: ProblemSlide },
  { id: "solution", title: "The solution", Component: SolutionSlide },
  { id: "cargo", title: "NDL Cargo", Component: CargoSlide },
  { id: "courier", title: "NDL Courier", Component: CourierSlide },
  { id: "how", title: "How the courier works", Component: HowSlide },
  { id: "network", title: "Planned network", Component: NetworkSlide },
  { id: "technology", title: "Technology", Component: TechSlide },
  { id: "model", title: "Business model", Component: ModelSlide },
  { id: "impact", title: "Impact", Component: ImpactSlide },
  { id: "traction", title: "Traction and market", Component: TractionSlide },
  { id: "ask", title: "The ask", Component: AskSlide },
];

export function SlideView({ index }: { index: number }) {
  const slide = SLIDES[index];
  if (!slide) return null;
  const { Component } = slide;
  return (
    <SlideMeta.Provider value={{ n: index + 1, total: SLIDES.length }}>
      <Component />
    </SlideMeta.Provider>
  );
}
