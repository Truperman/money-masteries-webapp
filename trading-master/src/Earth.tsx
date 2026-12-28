import { useEffect, useRef } from "react";
import { useT } from "./lang";
import {
  EARTH_IDS,
  createEarthState,
  earthFrame,
  earthKey,
  earthPointerDown,
  earthPointerMove,
  earthPointerUp,
  earthPose,
  type EarthState,
} from "./earthMotion";

type Status = "paused" | "skip" | "step";

function bindEarth(input: HTMLElement, onStatus: (state: EarthState, status: Status) => void) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const state = createEarthState(performance.now(), reduced);
  const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });
  const emit = (status: Status) => onStatus(state, status);

  const down = (event: PointerEvent) => {
    const sample = { pointerId: event.pointerId, button: event.button, clientX: event.clientX, clientY: event.clientY, time: performance.now() };
    if (!earthPointerDown(state, sample)) return;
    event.preventDefault();
    if (event.isTrusted) input.setPointerCapture(event.pointerId);
    input.classList.add("dragging");
    emit("step");
  };
  const move = (event: PointerEvent) => {
    const sample = { pointerId: event.pointerId, button: event.button, clientX: event.clientX, clientY: event.clientY, time: performance.now() };
    if (!earthPointerMove(state, sample, viewport())) return;
    event.preventDefault();
    emit("step");
  };
  const finish = (event: PointerEvent, cancelVelocity: boolean) => {
    if (!earthPointerUp(state, { pointerId: event.pointerId, time: performance.now() }, cancelVelocity)) return;
    input.classList.remove("dragging");
    emit("step");
  };
  const key = (event: KeyboardEvent) => {
    if (!earthKey(state, event.key, performance.now())) return;
    event.preventDefault();
    emit("step");
  };
  const visibility = () => {
    state.hidden = document.hidden;
    state.last = performance.now();
    if (document.hidden) {
      state.drag = false;
      state.pid = null;
      state.vx = 0;
      state.vy = 0;
      input.classList.remove("dragging");
    }
    emit(document.hidden ? "paused" : "step");
  };

  const up = (event: PointerEvent) => finish(event, false);
  const cancel = (event: PointerEvent) => finish(event, true);
  const lost = (event: PointerEvent) => {
    if (state.drag) finish(event, false);
  };
  input.addEventListener("pointerdown", down);
  input.addEventListener("pointermove", move);
  input.addEventListener("pointerup", up);
  input.addEventListener("pointercancel", cancel);
  input.addEventListener("lostpointercapture", lost);
  input.addEventListener("keydown", key);
  document.addEventListener("visibilitychange", visibility);
  const observer = new IntersectionObserver(
    (entries) => {
      state.inView = entries[0]?.isIntersecting ?? true;
      state.last = performance.now();
      state.nextTickAt = state.last;
      emit(state.inView ? "step" : "paused");
    },
    { threshold: 0 },
  );
  observer.observe(input);

  let frame = 0;
  let running = true;
  const loop = (now: number) => {
    if (!running) return;
    const status = earthFrame(state, now);
    if (status !== "skip") emit(status);
    frame = requestAnimationFrame(loop);
  };
  emit("step");
  if (!reduced) frame = requestAnimationFrame(loop);

  return () => {
    running = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    input.removeEventListener("pointerdown", down);
    input.removeEventListener("pointermove", move);
    input.removeEventListener("pointerup", up);
    input.removeEventListener("pointercancel", cancel);
    input.removeEventListener("lostpointercapture", lost);
    input.removeEventListener("keydown", key);
    document.removeEventListener("visibilitychange", visibility);
  };
}

function splineUrl(): string {
  const value = import.meta.env.VITE_EARTH_SPLINE_URL;
  return typeof value === "string" ? value.trim() : "";
}

async function mountSpline(canvas: HTMLCanvasElement, input: HTMLElement, url: string) {
  const { Application } = await import("@splinetool/runtime");
  const parent = canvas.parentElement;
  const app = new Application(canvas, { renderMode: "manual" });
  await app.load(url);
  try {
    app.setBackgroundColor("transparent");
  } catch {
    /* Some scenes ignore a transparent clear. */
  }
  const size = () => ({ width: parent?.clientWidth || 480, height: parent?.clientHeight || 480 });
  const first = size();
  app.setSize(first.width, first.height);
  const earth = app.findObjectById(EARTH_IDS.earth);
  const clouds = app.findObjectById(EARTH_IDS.clouds);
  if (!earth || !clouds) console.warn("Spline scene is missing an earth or cloud object id.");
  const deg = Math.PI / 180;
  const setRot = (object: { rotation: { x: number; y: number; z: number } } | undefined, rotation: { x: number; y: number; z: number }) => {
    if (!object) return;
    object.rotation.x = rotation.x * deg;
    object.rotation.y = rotation.y * deg;
    object.rotation.z = rotation.z * deg;
  };
  let stopped = false;
  const unbind = bindEarth(input, (state, status) => {
    if (status === "paused") {
      if (!stopped) {
        app.stop();
        stopped = true;
      }
      return;
    }
    if (stopped) {
      app.play();
      stopped = false;
    }
    const pose = earthPose(state);
    setRot(earth, pose.earth);
    setRot(clouds, pose.clouds);
    app.requestRender();
  });
  const resize = new ResizeObserver(() => {
    const next = size();
    app.setSize(next.width, next.height);
    app.requestRender();
  });
  if (parent) resize.observe(parent);
  return () => {
    unbind();
    resize.disconnect();
    app.dispose();
  };
}

function disposeMaterial(material: import("three").Material | import("three").Material[]) {
  if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
  else material.dispose();
}

async function mountGlobe(canvas: HTMLCanvasElement, input: HTMLElement) {
  const THREE = await import("three");
  const parent = canvas.parentElement;
  const mobile = window.matchMedia("(max-width: 719px)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !mobile, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(mobile ? 1.25 : 1.75, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.z = 5.2;

  const loader = new THREE.TextureLoader();
  const load = (url: string) =>
    new Promise<import("three").Texture>((resolve, reject) => {
      loader.load(url, resolve, undefined, () => reject(new Error(url)));
    });
  const asset = (file: string) => `${import.meta.env.BASE_URL}${file}`;
  const [day, clouds] = await Promise.all([load(asset("earth/earth-day.jpg")), load(asset("earth/earth-clouds.png"))]);
  day.colorSpace = THREE.SRGBColorSpace;
  day.anisotropy = 8;
  clouds.anisotropy = 4;

  const segments = mobile ? 40 : 64;
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(1, segments, segments),
    new THREE.MeshStandardMaterial({ map: day, roughness: 0.82, metalness: 0.04 }),
  );
  const cloudLayer = new THREE.Mesh(
    new THREE.SphereGeometry(1.018, segments, segments),
    new THREE.MeshStandardMaterial({ map: clouds, transparent: true, depthWrite: false, opacity: 0.92, roughness: 1 }),
  );
  earth.rotation.order = "XYZ";
  cloudLayer.rotation.order = "XYZ";

  const haloMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      void main() {
        float ndv = dot(normalize(vNormal), vec3(0.0, 0.0, 1.0));
        float fres = pow(clamp(0.72 - ndv, 0.0, 1.0), 1.85);
        float edge = smoothstep(0.0, 0.32, abs(ndv));
        gl_FragColor = vec4(0.42, 0.66, 1.0, fres * edge);
      }
    `,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.2, segments, segments), haloMaterial);
  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(1.012, segments, segments),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float fres = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 3.1);
          gl_FragColor = vec4(0.36, 0.58, 1.0, 0.62) * fres;
        }
      `,
    }),
  );

  scene.add(earth, cloudLayer, halo, rim);
  scene.add(new THREE.AmbientLight(0xb7c9e6, 0.72));
  const sun = new THREE.DirectionalLight(0xfff3e2, 2.55);
  sun.position.set(3.4, 1.15, 2.6);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x2458a6, 0.62);
  fill.position.set(-3.1, -0.6, 1.4);
  scene.add(fill);

  const deg = Math.PI / 180;
  const fit = () => {
    const width = parent?.clientWidth || 480;
    const height = parent?.clientHeight || 480;
    renderer.setSize(width, height, false);
    const aspect = width / Math.max(1, height);
    camera.aspect = aspect;
    const vFov = (camera.fov * Math.PI) / 180;
    const smaller = Math.min(aspect, 1);
    // Halo diameter is 2.4. Keep it well inside the shorter side so the glow,
    // including while the box bobs, never touches the canvas edge.
    const fill = Math.min(width, height) < 220 ? 0.54 : 0.64;
    camera.position.z = 2.4 / (fill * smaller * 2 * Math.tan(vFov / 2));
    camera.updateProjectionMatrix();
  };
  fit();
  let stopped = false;
  const render = (state: EarthState) => {
    const pose = earthPose(state);
    earth.rotation.set(pose.earth.x * deg, pose.earth.y * deg, pose.earth.z * deg);
    cloudLayer.rotation.set(pose.clouds.x * deg, pose.clouds.y * deg, pose.clouds.z * deg);
    renderer.render(scene, camera);
  };
  const unbind = bindEarth(input, (state, status) => {
    if (status === "paused") {
      stopped = true;
      return;
    }
    stopped = false;
    render(state);
  });
  const resize = new ResizeObserver(() => {
    fit();
    if (!stopped) renderer.render(scene, camera);
  });
  if (parent) resize.observe(parent);

  return () => {
    unbind();
    resize.disconnect();
    day.dispose();
    clouds.dispose();
    earth.geometry.dispose();
    cloudLayer.geometry.dispose();
    halo.geometry.dispose();
    rim.geometry.dispose();
    disposeMaterial(earth.material);
    disposeMaterial(cloudLayer.material);
    haloMaterial.dispose();
    disposeMaterial(rim.material);
    renderer.dispose();
  };
}

export function Earth() {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const input = inputRef.current;
    if (!canvas || !input) return;
    let dead = false;
    let cleanup = () => {};
    const url = splineUrl();
    (async () => {
      if (url) {
        try {
          cleanup = await mountSpline(canvas, input, url);
          if (dead) cleanup();
          return;
        } catch (error) {
          console.error("EARTH_RUNTIME_ERROR", error);
        }
      }
      if (dead) return;
      try {
        cleanup = await mountGlobe(canvas, input);
      } catch (error) {
        console.error("EARTH_RUNTIME_ERROR", error);
        return;
      }
      if (dead) cleanup();
    })();
    return () => {
      dead = true;
      cleanup();
    };
  }, []);

  return (
    <div className="earth-float">
      <canvas ref={canvasRef} />
      <div ref={inputRef} className="earth-hit" role="application" tabIndex={0} aria-label={t("Interactive Earth: drag to rotate", "Tierra interactiva: arrastra para girarla", "Terra interativa: arraste para girar")} />
    </div>
  );
}
