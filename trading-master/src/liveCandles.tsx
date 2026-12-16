import { useEffect, useRef } from "react";

type Bar = { open: number; high: number; low: number; close: number; volume: number; born: number };

const CANDLE_MS = 1500;

/** A quiet streaming tape: new bars form on the right, the live bar ticks, and a burst lifts volume. */
export function LiveCandles() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const history: Bar[] = [];
    let price = 100;
    let drift = 0.2;
    let forming: Bar = { open: price, high: price, low: price, close: price, volume: 0.2, born: 0 };
    let nextBurst = 0;
    let burst = 0;
    let viewLow = 94;
    let viewHigh = 106;
    let timeOffset = 0;
    let pauseStarted = 0;
    let inView = true;
    let running = true;
    let frame = 0;

    const origin = performance.now();
    const seed = () => {
      let cursor = 100;
      for (let i = 0; i < 42; i += 1) {
        const open = cursor;
        cursor += Math.sin(i * 0.7) * 1.4 + Math.cos(i * 0.31) * 0.6;
        const close = cursor;
        history.push({
          open,
          close,
          high: Math.max(open, close) + 0.7,
          low: Math.min(open, close) - 0.55,
          volume: 0.15 + ((i * 3) % 5) * 0.06,
          born: origin - (42 - i) * CANDLE_MS,
        });
      }
      price = cursor;
      forming = { open: price, high: price + 0.4, low: price - 0.3, close: price, volume: 0.25, born: origin };
    };
    seed();
    nextBurst = origin + 1400;

    const draw = (now: number) => {
      const sim = reduced ? forming.born + 400 : now - timeOffset;
      const width = parent.clientWidth || 640;
      const height = Math.max(parent.clientHeight, 280);
      const dpr = Math.min(width < 800 ? 1.25 : 1.75, window.devicePixelRatio || 1);
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (!reduced && inView) {
        const dt = 1 / 60;
        if (sim >= nextBurst) {
          burst = 1;
          drift += (Math.sin(sim * 0.001) < 0 ? -1 : 1) * (2.2 + (sim % 7) * 0.08);
          nextBurst = sim + 3400 + (sim % 1300);
        }
        burst *= Math.exp(-dt * 1.7);
        drift += (Math.sin(sim * 0.013) + Math.cos(sim * 0.029)) * 0.045;
        drift *= 0.99;
        drift += (100 - price) * 0.0015;
        price += drift * dt * 14;
        forming.close = price;
        forming.high = Math.max(forming.high, price);
        forming.low = Math.min(forming.low, price);
        forming.volume = 0.16 + burst * 0.84;
        if (sim - forming.born >= CANDLE_MS) {
          history.push({ ...forming, close: price });
          forming = { open: price, high: price, low: price, close: price, volume: 0.16, born: forming.born + CANDLE_MS };
        }
      }

      const slot = Math.max(8, Math.min(16, width / 42));
      const gutter = 64;
      const right = width - gutter;
      const xOf = (born: number) => right - ((sim - born) / CANDLE_MS) * slot;
      while (history.length > 4 && xOf(history[0].born) < -slot * 2) history.shift();

      let low = forming.low;
      let high = forming.high;
      for (const bar of history) {
        if (xOf(bar.born) < -slot || xOf(bar.born) > width + slot) continue;
        low = Math.min(low, bar.low);
        high = Math.max(high, bar.high);
      }
      const pad = Math.max(2.5, (high - low) * 0.35);
      viewLow += (low - pad - viewLow) * (reduced ? 1 : 0.08);
      viewHigh += (high + pad - viewHigh) * (reduced ? 1 : 0.08);
      const span = viewHigh - viewLow || 1;
      const plotTop = height * 0.1;
      const plotBottom = height * 0.8;
      const yOf = (value: number) => plotTop + (1 - (value - viewLow) / span) * (plotBottom - plotTop);
      const twitch = reduced ? 0 : Math.sin(sim * 0.02) * 0.45 + Math.sin(sim * 0.051) * 0.28;
      ctx.strokeStyle = "rgba(244,247,251,0.06)";
      ctx.lineWidth = 1;
      for (const row of [0.25, 0.5, 0.75]) {
        const y = plotTop + (plotBottom - plotTop) * row;
        ctx.beginPath();
        ctx.moveTo(width * 0.42, y);
        ctx.lineTo(width - 24, y);
        ctx.stroke();
      }
      if (width > 980) {
        for (let level = 0; level < 6; level += 1) {
          const bid = level % 2 === 0;
          const pulse = reduced ? 0.5 : Math.sin(sim * 0.003 + level) * 0.5 + 0.5;
          const barWidth = 12 + pulse * 28;
          ctx.fillStyle = bid ? "rgba(61,220,151,0.28)" : "rgba(255,107,129,0.26)";
          ctx.fillRect(width - 22 - barWidth, plotTop + 86 + level * 13, barWidth, 5);
        }
      }

      const paint = (bar: Bar, live: boolean) => {
        const x = xOf(bar.born);
        if (x < -30 || x > width + 30) return;
        const up = bar.close >= bar.open;
        const wickHigh = live ? bar.high + Math.abs(twitch) * (0.55 + burst * 1.8) : bar.high;
        const wickLow = live ? bar.low - Math.abs(twitch) * (0.4 + burst) : bar.low;
        ctx.strokeStyle = up ? "rgba(61,220,151,0.95)" : "rgba(255,107,129,0.95)";
        ctx.fillStyle = up ? "rgba(61,220,151,0.82)" : "rgba(255,107,129,0.78)";
        ctx.lineWidth = live ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(x, yOf(wickHigh));
        ctx.lineTo(x, yOf(wickLow));
        ctx.stroke();
        const top = yOf(Math.max(bar.open, bar.close));
        const bottom = yOf(Math.min(bar.open, bar.close));
        const body = Math.max(3, slot * 0.58);
        ctx.globalAlpha = live ? 0.95 : 0.72;
        ctx.fillRect(x - body / 2, top, body, Math.max(2, bottom - top));
        ctx.globalAlpha = 1;
        const volumeHeight = live ? 8 + burst * 36 : 4 + bar.volume * 16;
        ctx.fillStyle = up ? `rgba(61,220,151,${live ? 0.28 + burst * 0.45 : 0.16})` : `rgba(255,107,129,${live ? 0.26 + burst * 0.4 : 0.14})`;
        ctx.fillRect(x - body / 2, height - 14 - volumeHeight, body, volumeHeight);
        if (live && burst > 0.45) {
          ctx.strokeStyle = `rgba(244,232,204,${burst * 0.45})`;
          for (let mark = 0; mark < 4; mark += 1) {
            const markX = x + (mark - 1.5) * 3.2;
            ctx.beginPath();
            ctx.moveTo(markX, yOf(wickHigh) - 6 - mark * 3);
            ctx.lineTo(markX, yOf(wickLow) + 4);
            ctx.stroke();
          }
        }
      };

      const line: { x: number; y: number }[] = [];
      const mark = (bar: Bar) => {
        const x = xOf(bar.born);
        if (x < -30 || x > width + 30) return;
        line.push({ x, y: yOf(bar.close) });
      };
      for (const bar of history) {
        paint(bar, false);
        mark(bar);
      }
      paint(forming, true);
      mark(forming);
      if (line.length > 1) {
        ctx.beginPath();
        line.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
        ctx.strokeStyle = "rgba(244,247,251,0.72)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        const last = line[line.length - 1];
        if (last && last.x > width * 0.5) {
          const es = 6012.5 + (forming.close - 100) * 3.1;
          const label = `ES ${es.toFixed(2)}`;
          ctx.font = "600 12px Manrope, sans-serif";
          const boxWidth = ctx.measureText(label).width + 16;
          const narrow = width < 760;
          const boxX = narrow ? width - boxWidth - 12 : Math.max(18, Math.min(last.x - boxWidth - 8, width - boxWidth - 24));
          const boxY = narrow ? 16 : Math.max(12, last.y - 26);
          ctx.fillStyle = "rgba(7,12,24,0.88)";
          ctx.strokeStyle = forming.close >= forming.open ? "rgba(61,220,151,0.95)" : "rgba(255,107,129,0.95)";
          ctx.lineWidth = 1;
          ctx.fillRect(boxX, boxY, boxWidth, 22);
          ctx.strokeRect(boxX, boxY, boxWidth, 22);
          ctx.fillStyle = "#f4f7fb";
          ctx.fillText(label, boxX + 8, boxY + 15);
        }
      }
    };

    const loop = (now: number) => {
      if (!running) return;
      const paused = document.hidden || !inView;
      if (paused) {
        if (!pauseStarted) pauseStarted = now;
      } else {
        if (pauseStarted) {
          timeOffset += now - pauseStarted;
          pauseStarted = 0;
        }
        draw(now);
      }
      frame = requestAnimationFrame(loop);
    };

    draw(performance.now());
    if (!reduced) frame = requestAnimationFrame(loop);

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0 },
    );
    observer.observe(canvas);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);
  return <canvas ref={ref} className="candles live" aria-hidden="true" />;
}
