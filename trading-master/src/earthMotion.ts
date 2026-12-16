/** David's Spline interaction, in degrees. Clouds use y + c. The halo is not posed. */
export const EARTH_IDS = {
  earth: "7e970b3e-658a-40c7-8fca-0a91f07768ae",
  clouds: "dbf537d1-f225-4386-b3b5-caee5953e2c5",
  halo: "befb13ee-34cc-4380-804e-dab2e75578db",
} as const;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export type EarthState = {
  x: number;
  y: number;
  z: number;
  c: number;
  vx: number;
  vy: number;
  drag: boolean;
  pid: number | null;
  px: number;
  py: number;
  pt: number;
  last: number;
  released: number;
  auto: number;
  inView: boolean;
  hidden: boolean;
  nextTickAt: number;
  reduced: boolean;
};

export type EarthPose = {
  earth: { x: number; y: number; z: number };
  clouds: { x: number; y: number; z: number };
};

export function createEarthState(now: number, reduced = false): EarthState {
  return {
    x: -12,
    y: -78,
    z: -15,
    c: 0,
    vx: 0,
    vy: 0,
    drag: false,
    pid: null,
    px: 0,
    py: 0,
    pt: 0,
    last: now,
    released: -10000,
    auto: reduced ? 0 : 1,
    inView: true,
    hidden: false,
    nextTickAt: now,
    reduced,
  };
}

export function earthPose(state: EarthState): EarthPose {
  return {
    earth: { x: state.x, y: state.y, z: state.z },
    clouds: { x: state.x, y: state.y + state.c, z: state.z },
  };
}

type PointerSample = { pointerId: number; button: number; clientX: number; clientY: number; time: number };

export function earthPointerDown(state: EarthState, event: PointerSample): boolean {
  if (state.pid !== null || event.button > 0) return false;
  state.pid = event.pointerId;
  state.drag = true;
  state.vx = 0;
  state.vy = 0;
  state.auto = 0;
  state.px = event.clientX;
  state.py = event.clientY;
  state.pt = event.time;
  return true;
}

export function earthPointerMove(
  state: EarthState,
  event: PointerSample,
  viewport: { width: number; height: number },
): boolean {
  if (!state.drag || event.pointerId !== state.pid) return false;
  const now = event.time;
  const dt = Math.max(0.008, (now - state.pt) / 1000);
  const gain = 145 / Math.max(320, Math.min(viewport.width, viewport.height));
  const dx = (event.clientX - state.px) * gain;
  const dy = (event.clientY - state.py) * gain;
  state.y += dx;
  state.x += dy;
  const blend = 1 - Math.exp(-dt * 22);
  state.vy += (clamp(dx / dt, -95, 95) - state.vy) * blend;
  state.vx += (clamp(dy / dt, -75, 75) - state.vx) * blend;
  state.px = event.clientX;
  state.py = event.clientY;
  state.pt = now;
  return true;
}

export function earthPointerUp(state: EarthState, event: { pointerId: number; time: number }, cancelVelocity: boolean): boolean {
  if (event.pointerId !== state.pid) return false;
  const now = event.time;
  if (cancelVelocity) {
    state.vx = 0;
    state.vy = 0;
  } else if (now - state.pt > 110) {
    const decay = Math.exp(-(now - state.pt) / 180);
    state.vx *= decay;
    state.vy *= decay;
  }
  state.drag = false;
  state.pid = null;
  state.released = now;
  return true;
}

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [0, -5],
  ArrowRight: [0, 5],
  ArrowUp: [-5, 0],
  ArrowDown: [5, 0],
};

export function earthKey(state: EarthState, key: string, now: number): boolean {
  const step = KEYS[key];
  if (!step) return false;
  state.x += step[0];
  state.y += step[1];
  state.vx = 0;
  state.vy = 0;
  state.released = now;
  state.auto = 0;
  return true;
}

export function earthFrame(state: EarthState, now: number): "paused" | "skip" | "step" {
  if (state.hidden || !state.inView) {
    state.last = now;
    state.nextTickAt = now;
    return "paused";
  }
  if (now + 0.5 < state.nextTickAt) return "skip";
  const dt = clamp((now - state.last) / 1000, 0, 0.1);
  state.last = now;
  state.nextTickAt = now - state.nextTickAt > 1000 / 30 ? now + 1000 / 60 : state.nextTickAt + 1000 / 60;
  if (!state.drag && !state.reduced) {
    const damping = Math.exp(-2.5 * dt);
    state.x += (state.vx * (1 - damping)) / 2.5;
    state.y += (state.vy * (1 - damping)) / 2.5;
    state.vx *= damping;
    state.vy *= damping;
    const idle = now - state.released > 2200;
    state.auto += (Number(idle) - state.auto) * (1 - Math.exp(-dt * 2));
    state.y += (360 / 105) * state.auto * dt;
  }
  if (!state.reduced) state.c += (360 / 115 - 360 / 105) * dt;
  return "step";
}
