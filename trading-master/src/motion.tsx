import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

export function CountUp({ value, format }: { value: number; format: (next: number) => string }) {
  const reduced = useReducedMotion();
  const from = useRef(reduced ? value : 0);
  const [shown, setShown] = useState(from.current);
  useEffect(() => {
    if (reduced) {
      from.current = value;
      setShown(value);
      return;
    }
    const startValue = from.current;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 850);
      const eased = 1 - (1 - t) ** 3;
      const next = startValue + (value - startValue) * eased;
      from.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
      else from.current = value;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [reduced, value]);
  return <>{format(shown)}</>;
}

/** Fills once, up to `percent` of the ring. It does not keep running. */
export function GoalRing({ percent }: { percent: number }) {
  const reduced = useReducedMotion();
  const rawId = useId().replace(/:/g, "");
  const [shown, setShown] = useState(reduced ? percent : 0);
  useEffect(() => {
    if (reduced) {
      setShown(percent);
      return;
    }
    const frame = requestAnimationFrame(() => setShown(percent));
    return () => cancelAnimationFrame(frame);
  }, [reduced, percent]);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, shown));
  const offset = circumference * (1 - clamped / 100);
  return (
    <svg className="goal-ring" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id={rawId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#9cc2ff" />
          <stop offset="48%" stopColor="#2e7bff" />
          <stop offset="100%" stopColor="#e4c27a" />
        </linearGradient>
      </defs>
      <circle className="track" cx="50" cy="50" r={radius} fill="none" strokeWidth="7" />
      <circle
        className="progress"
        cx="50"
        cy="50"
        r={radius}
        fill="none"
        stroke={`url(#${rawId})`}
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
      />
    </svg>
  );
}

export function SpringFill({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const current = useRef(reduced ? value : 0);
  const velocity = useRef(0);
  const [width, setWidth] = useState(current.current);
  useEffect(() => {
    if (reduced) {
      current.current = value;
      setWidth(value);
      return;
    }
    let frame = 0;
    const tick = () => {
      const x = current.current;
      const force = (value - x) * 0.18;
      velocity.current = (velocity.current + force) * 0.72;
      current.current = x + velocity.current;
      setWidth(current.current);
      if (Math.abs(value - current.current) > 0.2 || Math.abs(velocity.current) > 0.08) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced, value]);
  return <span style={{ width: `${Math.max(0, Math.min(100, width))}%` }} />;
}

export function tiltMove(event: ReactPointerEvent<HTMLElement>) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (window.matchMedia("(pointer: coarse)").matches) return;
  const el = event.currentTarget;
  const box = el.getBoundingClientRect();
  const px = (event.clientX - box.left) / box.width - 0.5;
  const py = (event.clientY - box.top) / box.height - 0.5;
  el.style.transform = `perspective(800px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 8).toFixed(2)}deg) translateY(-2px)`;
}

export function tiltLeave(event: ReactPointerEvent<HTMLElement>) {
  event.currentTarget.style.transform = "";
}

export function CandleField({ compact = false, quiet = false }: { compact?: boolean; quiet?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const count = quiet ? 18 : compact ? 28 : 48;
    let price = 100;
    const candles = Array.from({ length: count }, (_, index) => {
      const open = price;
      price = Math.max(30, price + Math.sin(index * 1.3) * 1.6 + Math.cos(index * 0.45) * 1.1);
      const close = price;
      return { open, close, high: Math.max(open, close) + 0.9, low: Math.min(open, close) - 0.9 };
    });
    const particles = Array.from({ length: quiet || compact ? 0 : 36 }, (_, index) => ({
      x: (index * 97) % 1000,
      y: (index * 53) % 400,
      r: 0.7 + (index % 4) * 0.35,
      speed: 0.012 + (index % 5) * 0.006,
      alpha: 0.12 + (index % 5) * 0.06,
    }));
    let frame = 0;
    let running = true;
    const draw = (time: number) => {
      const width = parent.clientWidth || 640;
      const height = compact ? 132 : Math.max(parent.clientHeight, 280);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const glow = ctx.createRadialGradient(width * 0.72, height * 0.35, 20, width * 0.72, height * 0.35, width * 0.5);
      glow.addColorStop(0, quiet ? "rgba(46,123,255,0.07)" : "rgba(46,123,255,0.22)");
      glow.addColorStop(1, "rgba(46,123,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
      const lows = Math.min(...candles.map((candle) => candle.low));
      const highs = Math.max(...candles.map((candle) => candle.high));
      const span = highs - lows || 1;
      const slot = width / count;
      const drift = reduced ? 0 : (time / (quiet ? 180 : 48)) % slot;
      const yOf = (value: number) => 16 + (1 - (value - lows) / span) * (height - 32);
      candles.forEach((candle, index) => {
        const breathe = !quiet && index === candles.length - 1 && !reduced ? Math.sin(time / 520) * 1.4 : 0;
        const x = index * slot - drift + slot * 0.5;
        if (x < -30 || x > width + 30) return;
        const up = candle.close + breathe >= candle.open;
        ctx.strokeStyle = quiet
          ? up
            ? "rgba(156,194,255,0.32)"
            : "rgba(228,194,122,0.26)"
          : up
            ? "rgba(61,220,151,0.95)"
            : "rgba(255,107,129,0.95)";
        ctx.fillStyle = quiet
          ? up
            ? "rgba(156,194,255,0.2)"
            : "rgba(228,194,122,0.16)"
          : up
            ? "rgba(61,220,151,0.9)"
            : "rgba(255,107,129,0.82)";
        ctx.lineWidth = quiet ? 1 : 1.4;
        ctx.beginPath();
        ctx.moveTo(x, yOf(candle.high + breathe));
        ctx.lineTo(x, yOf(candle.low));
        ctx.stroke();
        const top = yOf(Math.max(candle.open, candle.close + breathe));
        const bottom = yOf(Math.min(candle.open, candle.close + breathe));
        const body = Math.max(3, slot * 0.46);
        ctx.shadowColor = up ? "rgba(61,220,151,0.45)" : "rgba(255,107,129,0.35)";
        ctx.shadowBlur = compact || quiet ? 0 : 8;
        ctx.fillRect(x - body / 2, top, body, Math.max(2, bottom - top));
        ctx.shadowBlur = 0;
      });
      particles.forEach((particle, index) => {
        const px = ((particle.x + (reduced ? 0 : time * particle.speed)) % (width + 40)) - 20;
        const py = (particle.y + Math.sin(time / 900 + index) * (reduced ? 0 : 10) + height) % height;
        ctx.fillStyle = `rgba(198,220,255,${particle.alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, particle.r, 0, Math.PI * 2);
        ctx.fill();
      });
    };
    const loop = (time: number) => {
      if (!running) return;
      if (document.visibilityState === "visible") draw(time);
      frame = requestAnimationFrame(loop);
    };
    draw(0);
    if (!reduced) frame = requestAnimationFrame(loop);
    return () => {
      running = false;
      cancelAnimationFrame(frame);
    };
  }, [compact, quiet]);
  const className = ["candles", compact ? "compact" : "", quiet ? "quiet" : ""].filter(Boolean).join(" ");
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

export function ConfettiBurst({ burst }: { burst: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!burst) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ["#2E7BFF", "#9CC2FF", "#3DDC97", "#E4C27A", "#F4F7FB"];
    const pieces = Array.from({ length: 88 }, () => ({
      x: width * (0.35 + Math.random() * 0.3),
      y: height * 0.32,
      vx: (Math.random() - 0.5) * 13,
      vy: -7 - Math.random() * 8,
      size: 3 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)] ?? "#2E7BFF",
      rot: Math.random() * 6,
      spin: (Math.random() - 0.5) * 0.28,
    }));
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      pieces.forEach((piece) => {
        piece.vy += 0.18;
        piece.x += piece.vx;
        piece.y += piece.vy;
        piece.rot += piece.spin;
        ctx.save();
        ctx.translate(piece.x, piece.y);
        ctx.rotate(piece.rot);
        ctx.fillStyle = piece.color;
        ctx.fillRect(-piece.size, -piece.size * 0.35, piece.size * 2, piece.size * 0.7);
        ctx.restore();
      });
      if (now - start < 1500) frame = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, width, height);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [burst]);
  if (typeof document === "undefined") return null;
  return createPortal(<canvas ref={ref} className="confetti" aria-hidden="true" />, document.body);
}
