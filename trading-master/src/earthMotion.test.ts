import { describe, expect, it } from "vitest";
import { createEarthState, earthFrame, earthKey, earthPointerDown, earthPointerMove, earthPointerUp, earthPose } from "./earthMotion";

describe("earth motion", () => {
  it("starts at David's pose and leaves the halo unmoved", () => {
    const state = createEarthState(0);
    expect(earthPose(state)).toEqual({
      earth: { x: -12, y: -78, z: -15 },
      clouds: { x: -12, y: -78, z: -15 },
    });
  });

  it("auto-rotates one full turn in 105 seconds and drifts the clouds slower", () => {
    const state = createEarthState(0);
    let now = 0;
    for (let i = 0; i < 105 * 60; i += 1) {
      now += 1000 / 60;
      earthFrame(state, now);
    }
    expect(state.y).toBeCloseTo(-78 + 360, 1);
    expect(state.c).toBeCloseTo((360 / 115 - 360 / 105) * 105, 1);
    expect(earthPose(state).clouds.y).toBeCloseTo(state.y + state.c, 5);
  });

  it("holds auto-spin until about 2.2s after release, then eases back in", () => {
    const state = createEarthState(0);
    earthPointerDown(state, { pointerId: 1, button: 0, clientX: 0, clientY: 0, time: 5000 });
    earthPointerUp(state, { pointerId: 1, time: 5100 }, false);
    const yAtRelease = state.y;
    let now = 5100;
    while (now < 5100 + 2000) {
      now += 1000 / 60;
      earthFrame(state, now);
    }
    expect(Math.abs(state.y - yAtRelease)).toBeLessThan(0.2);
    while (now < 5100 + 5000) {
      now += 1000 / 60;
      earthFrame(state, now);
    }
    expect(state.y).toBeGreaterThan(yAtRelease + 4);
    expect(state.auto).toBeGreaterThan(0.8);
  });

  it("drags yaw with horizontal movement and pitch with vertical movement", () => {
    const state = createEarthState(0);
    earthPointerDown(state, { pointerId: 4, button: 0, clientX: 100, clientY: 80, time: 1000 });
    earthPointerMove(state, { pointerId: 4, button: 0, clientX: 180, clientY: 50, time: 1030 }, { width: 1440, height: 900 });
    const gain = 145 / 900;
    expect(state.y).toBeCloseTo(-78 + 80 * gain, 5);
    expect(state.x).toBeCloseTo(-12 + -30 * gain, 5);
    expect(state.auto).toBe(0);
  });

  it("coasts on momentum, damps it, and freezes off-screen", () => {
    const state = createEarthState(0);
    state.drag = false;
    state.vx = 40;
    state.vy = -20;
    state.released = 0;
    const before = state.y;
    earthFrame(state, 1000 / 60);
    expect(state.y).not.toBe(before);
    expect(Math.abs(state.vy)).toBeLessThan(20);
    const parked = state.y;
    state.inView = false;
    for (let i = 0; i < 120; i += 1) earthFrame(state, 1000 + i * 16);
    expect(state.y).toBe(parked);
  });

  it("nudges with the arrow keys and stays still when motion is reduced", () => {
    const state = createEarthState(0);
    expect(earthKey(state, "ArrowRight", 3000)).toBe(true);
    expect(state.y).toBe(-73);
    expect(state.auto).toBe(0);
    const reduced = createEarthState(0, true);
    const y = reduced.y;
    const c = reduced.c;
    let now = 0;
    for (let i = 0; i < 180; i += 1) {
      now += 1000 / 60;
      earthFrame(reduced, now);
    }
    expect(reduced.y).toBe(y);
    expect(reduced.c).toBe(c);
  });
});
