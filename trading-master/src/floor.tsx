import { useEffect, useState } from "react";
import { useT } from "./lang";

type Quote = {
  symbol: string;
  price: number;
  base: number;
  step: number;
  digits: number;
  dir: "up" | "down";
};

const SEEDS: Quote[] = [
  { symbol: "ES", price: 6012.5, base: 6012.5, step: 0.25, digits: 2, dir: "up" },
  { symbol: "NQ", price: 21480.25, base: 21480.25, step: 0.25, digits: 2, dir: "up" },
  { symbol: "GC", price: 2684.1, base: 2684.1, step: 0.1, digits: 1, dir: "down" },
  { symbol: "BTC", price: 97420, base: 97420, step: 5, digits: 0, dir: "up" },
  { symbol: "ETH", price: 3642.2, base: 3642.2, step: 0.4, digits: 2, dir: "up" },
  { symbol: "SOL", price: 178.35, base: 178.35, step: 0.05, digits: 2, dir: "down" },
  { symbol: "SPX", price: 6012.5, base: 6012.5, step: 0.2, digits: 2, dir: "up" },
  { symbol: "DXY", price: 104.28, base: 104.28, step: 0.01, digits: 2, dir: "down" },
];

const FILLS = [
  { text: "+0.25 ES", tone: "up", delay: "0s", right: "7%" },
  { text: "−1.00 NQ", tone: "down", delay: "1.6s", right: "16%" },
  { text: "+0.4 GC", tone: "up", delay: "2.8s", right: "11%" },
  { text: "+12 BTC", tone: "up", delay: "3.8s", right: "21%" },
];

function formatPrice(quote: Quote): string {
  return quote.price.toLocaleString("en-US", { minimumFractionDigits: quote.digits, maximumFractionDigits: quote.digits });
}

function TapeRow({ quotes, flash, id }: { quotes: Quote[]; flash: number; id: string }) {
  return (
    <>
      {quotes.map((quote) => {
        const change = ((quote.price - quote.base) / quote.base) * 100;
        const up = quote.dir === "up";
        return (
          <span className={`tape-quote ${up ? "up" : "down"}`} key={`${id}-${quote.symbol}`}>
            <strong>{quote.symbol}</strong>
            <span className="tape-px" key={flash}>{formatPrice(quote)}</span>
            <span className="tape-chg">
              {up ? "▲" : "▼"} {change >= 0 ? "+" : ""}
              {change.toFixed(2)}%
            </span>
          </span>
        );
      })}
    </>
  );
}

export function FloorEnergy() {
  const t = useT();
  const [quotes, setQuotes] = useState(SEEDS);
  const [flash, setFlash] = useState(0);
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      setQuotes((rows) =>
        rows.map((row) => {
          if (Math.random() > 0.7) return row;
          const dir = Math.random() < 0.52 ? 1 : -1;
          const next = Math.max(row.step, row.price + dir * row.step * (1 + Math.floor(Math.random() * 3)));
          return { ...row, price: next, dir: dir > 0 ? "up" : "down" };
        }),
      );
      setFlash((value) => value + 1);
    }, 750);
    return () => window.clearInterval(id);
  }, [reduced]);

  return (
    <>
      <div className="floor-fills" aria-hidden="true">
        {FILLS.map((fill) => (
          <span key={fill.text} className={`fill-pop ${fill.tone}`} style={{ animationDelay: fill.delay, right: fill.right }}>
            {fill.text}
          </span>
        ))}
      </div>
      <div className="floor-tape">
        <p className="tape-note">
          <span className="session-bell" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15">
              <path d="M12 3.5a5.5 5.5 0 0 0-5.5 5.5v3.1L4.7 15a1 1 0 0 0 .8 1.6h13a1 1 0 0 0 .8-1.6L17.5 12.1V9A5.5 5.5 0 0 0 12 3.5z" fill="none" stroke="#3ddc97" strokeWidth="1.7" />
              <path d="M10 17.6a2 2 0 0 0 4 0" fill="none" stroke="#3ddc97" strokeWidth="1.7" />
            </svg>
            <span className="session-dot" />
          </span>
          {t("Sample session. Not a live market.", "Sesión de muestra. No es un mercado en vivo.", "Sessão de amostra. Não é um mercado ao vivo.")}
        </p>
        <div className="tape-viewport" aria-hidden="true">
          <div className="tape-track">
            <TapeRow quotes={quotes} flash={flash} id="a" />
            {reduced ? null : <TapeRow quotes={quotes} flash={flash} id="b" />}
          </div>
        </div>
      </div>
    </>
  );
}
