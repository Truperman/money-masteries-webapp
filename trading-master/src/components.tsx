import { useId } from "react";
import { affiliateDisclosure } from "./affiliateLinks";
import { QUOTES } from "./data";
import { translator, useLang, useT, type Lang } from "./lang";
import type { CopySource } from "./types";

export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#10203F" />
      <path
        d="M7 21.5 13.2 12l4.1 5.2L25 8.5"
        fill="none"
        stroke="#2E7BFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20.5 8.5H25V13"
        fill="none"
        stroke="#2E7BFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Ticker() {
  const t = useT();
  const loop = [...QUOTES, ...QUOTES];
  return (
    <div className="ticker-wrap">
      <p className="ticker-label">{t("Sample prices · not live", "Precios de muestra · no son en vivo", "Preços de amostra · não são ao vivo")}</p>
      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {loop.map(([symbol, price, change], index) => (
            <span className="tick" key={`${symbol}-${index}`}>
              <strong>{symbol}</strong>
              <span>{price}</span>
              <span className={change.startsWith("-") ? "down" : "up"}>{change}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function EquityChart({ values, tone = "up" }: { values: number[]; tone?: "up" | "down" | "idle" }) {
  const gradientId = useId();
  const t = useT();
  const width = 640;
  const height = 220;
  const pad = 12;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => {
    const x = pad + (index / Math.max(values.length - 1, 1)) * (width - pad * 2);
    const y = pad + (1 - (value - min) / span) * (height - pad * 2);
    return [x, y] as const;
  });
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point[0].toFixed(2)} ${point[1].toFixed(2)}`).join(" ");
  const last = points[points.length - 1] ?? [pad, height / 2];
  const first = points[0] ?? [pad, height / 2];
  const area = `${line} L${last[0].toFixed(2)} ${height} L${first[0].toFixed(2)} ${height} Z`;
  const stroke = tone === "down" ? "#FF6B81" : tone === "idle" ? "#8EA0B8" : "#2E7BFF";

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t("Illustrative equity curve", "Curva de capital ilustrativa", "Curva de patrimônio ilustrativa")}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={tone === "idle" ? "0.12" : "0.38"} />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((row) => (
        <line
          key={row}
          x1="0"
          x2={width}
          y1={height * row}
          y2={height * row}
          stroke="rgba(255,255,255,0.06)"
        />
      ))}
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={line} className="chart-line" pathLength={1} fill="none" stroke={stroke} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Orb({ level = 0, mode = "idle" }: { level?: number; mode?: "idle" | "speak" | "listen" }) {
  return (
    <div className="orb-block">
      <div className={`orb ${mode}`} style={{ ["--level" as string]: level }} aria-hidden="true">
        <span className="orb-ring" />
        <span className="orb-ring delay" />
        <span className="orb-core" />
        <span className="orb-glow" />
      </div>
    </div>
  );
}

/** The FTC affiliate disclosure. Its text lives in assets/revamp/affiliate-links.js, in three languages. */
export function Disclosure({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const lang = useLang();
  return (
    <aside className={compact ? "disclosure compact" : "disclosure"} data-affiliate-disclosure="">
      <strong>{t("Affiliate disclosure", "Aviso de afiliados", "Aviso de afiliados")}</strong>
      {/* The shared text opens with its own label; the heading above already says it. */}
      <p>{affiliateDisclosure(lang).replace(/^[^:]{3,30}:\s*/, "")}</p>
    </aside>
  );
}

export function SourceToggle({
  value,
  onChange,
  label,
}: {
  value: CopySource;
  onChange: (source: CopySource) => void;
  label: string;
}) {
  const t = useT();
  return (
    <div className="toggle" role="group" aria-label={label}>
      <button type="button" aria-pressed={value === "bot"} onClick={() => onChange("bot")}>
        Bot
      </button>
      <button type="button" aria-pressed={value === "manual"} onClick={() => onChange("manual")}>
        {t("Manual", "Manual", "Manual")}
      </button>
    </div>
  );
}

export function SampleBanner({ children }: { children: React.ReactNode }) {
  return <p className="sample-banner">{children}</p>;
}

export function sourceName(source: CopySource, lang: Lang = "en"): string {
  const t = translator(lang);
  return source === "bot" ? t("David's bot", "Bot de David", "Robô do David") : t("David manual", "Manual de David", "Manual do David");
}
