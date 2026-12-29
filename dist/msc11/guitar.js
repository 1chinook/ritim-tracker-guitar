import { activeRig, setPickup } from "../rig.js";
const guitar = document.querySelector("#msc11");
const tr = (a, b) => (document.documentElement.lang === "en" ? b : a);
function describe() {
  guitar.setAttribute(
    "aria-label",
    tr("Mooer MSC11 Pro · 3B gitarı aç", "Mooer MSC11 Pro · Open 3D guitar"),
  );
}
describe();
document.addEventListener("preferenceschange", describe);

guitar.addEventListener("click", async () => {
  if (document.querySelector("#mscViewer")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "mscViewer";
  dialog.setAttribute("aria-label", "Mooer MSC11 Pro · Polar White");
  dialog.innerHTML = `<header><b>MOOER MSC11 PRO · POLAR WHITE</b>
 <button autofocus aria-label="${tr("Kapat", "Close")}">×</button></header>
 <section><img src="msc11/polar.png" alt="Mooer MSC11 Pro"/></section>
 <footer><output role="status">${tr("3B model yükleniyor…", "Loading 3D model…")}</output>
 <button hidden>${tr("Ön görünüm", "Front view")}</button></footer>`;
  const [close, reset] = dialog.querySelectorAll("button");
  const strip = document.createElement("div");
  strip.className = "sx-pick";
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", tr("Manyetik", "Pickup"));
  dialog.querySelector("footer").before(strip);
  let highlight = () => {};
  const positions = tr(
    ["Köprü", "Köprü + Orta", "Orta", "Orta + Sap", "Sap"],
    ["Bridge", "Bridge + Mid", "Mid", "Mid + Neck", "Neck"],
  );
  const refresh = () => {
    const n = activeRig().pickup;
    Array.from(strip.children).forEach((b, i) =>
      b.setAttribute("aria-pressed", n === i + 1),
    );
    highlight(n);
  };
  positions.forEach((label, i) => {
    const b = document.createElement("button");
    b.textContent = i + 1 + " · " + label;
    b.onclick = () => {
      setPickup(i + 1);
      refresh();
    };
    strip.append(b);
  });
  refresh();
  const stage = dialog.querySelector("section");
  const status = dialog.querySelector("output");
  document.body.append(dialog);
  dialog.addEventListener("keydown", (e) => e.stopPropagation());
  close.onclick = () => dialog.close();
  dialog.showModal();
  const lifetime = new AbortController();
  const cleanups = [];
  function release() {
    lifetime.abort();
    while (cleanups.length) cleanups.pop()();
  }
  dialog.onclose = () => {
    release();
    dialog.remove();
  };
  const canvas = document.createElement("canvas");
  function fallback() {
    release();
    canvas.remove();
    stage.firstElementChild.hidden = false;
    reset.hidden = true;
    status.textContent = tr(
      "3B açılamadı. Blender önizlemesi gösteriliyor.",
      "3D unavailable. Showing Blender preview.",
    );
  }
  try {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
    if (!gl) throw Error("WebGL2");
    cleanups.push(() => gl.getExtension("WEBGL_lose_context")?.loseContext());
    const [T, bytes] = await Promise.all([
      import("../vendor/msc11/three.js"),
      fetch(new URL("polar.glb", import.meta.url), {
        signal: lifetime.signal,
      }).then((r) => {
        if (!r.ok) throw Error("Model unavailable");
        return r.arrayBuffer();
      }),
    ]);
    if (!dialog.open) return;
    const { scene: model } = await new T.GLTFLoader().parseAsync(bytes, "");
    if (!dialog.open) return;
    cleanups.push(() =>
      model.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      }),
    );
    const renderer = new T.WebGLRenderer({
      canvas,
      context: gl,
      alpha: true,
      antialias: true,
    });
    cleanups.push(() => renderer.dispose());
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new T.Scene();
    model.rotation.x = Math.PI / 2;
    renderer.toneMapping = T.AgXToneMapping;
    renderer.toneMappingExposure = 1.35;
    const bounds = new T.Box3().setFromObject(model, true);
    model.position.sub(bounds.getCenter(new T.Vector3()));
    const size = bounds.getSize(new T.Vector3());
    const environment = new T.RoomEnvironment();
    const pmrem = new T.PMREMGenerator(renderer);
    const reflection = pmrem.fromScene(environment);
    pmrem.dispose();
    environment.dispose();
    cleanups.push(() => reflection.dispose());
    scene.environment = reflection.texture;
    scene.environmentIntensity = 0.48;
    const key = new T.DirectionalLight(0xfff6ea, 1.5);
    key.position.set(-1, 3, 3);
    scene.add(model, key, new T.HemisphereLight(0xffffff, 0x887668, 0.7));
    const camera = new T.PerspectiveCamera(28, 1, 0.005, 50);
    const controls = new T.OrbitControls(camera, canvas);
    cleanups.push(() => controls.dispose());
    controls.minDistance = size.x * 0.14;
    controls.maxDistance = size.x * 7;
    controls.zoomToCursor = true;
    const draw = () => renderer.render(scene, camera);
    // The GLB is joined. Use Blender pickup coordinates in millimetres (Y up).
    const coils = [];
    model.traverse((o) => {
      if (
        !o.isMesh ||
        !["Polar white lacquer", "Ivory ABS"].includes(o.material.name)
      )
        return;
      const pos = o.geometry.attributes.position,
        colors = pos.clone();
      colors.array.fill(1);
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) < 4 || pos.getY(i) > 12 || Math.abs(pos.getZ(i)) > 42)
          continue;
        const slot = [223, 241, 282, 330].findIndex(
          (x) => Math.abs(pos.getX(i) - x) <= 9.1,
        );
        if (slot >= 0) coils.push({ colors, i, position: [1, 1, 3, 5][slot] });
      }
      o.geometry.setAttribute("color", colors);
      o.material.vertexColors = true;
    });
    highlight = (n) => {
      for (const { colors, i, position } of coils) {
        const active = Math.abs(n - position) <= 1;
        colors.setXYZ(i, 1, active ? 0.36 : 1, active ? 0.035 : 1);
        colors.needsUpdate = true;
      }
      draw();
    };
    cleanups.push(() => {
      highlight = () => {};
    });
    refresh();
    controls.addEventListener("change", draw);
    function home() {
      const w = stage.clientWidth,
        h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      controls.target.set(0, 0, 0);
      const distance =
        (Math.max(size.x / camera.aspect, size.y) * 0.55) /
        Math.tan((camera.fov * Math.PI) / 360);
      camera.position.set(0, -distance * 0.13, distance);
      controls.update();
      draw();
    }
    reset.onclick = home;
    reset.hidden = false;
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      tr(
        "Oklarla döndür, + ve − ile yakınlaştır veya uzaklaştır",
        "Arrow keys rotate, + and − zoom",
      ),
    );
    canvas.onkeydown = (e) => {
      const p = camera.position;
      const d = p.clone().sub(controls.target);
      const angle = Math.PI / 18;
      if (["ArrowLeft", "ArrowRight"].includes(e.key))
        d.applyAxisAngle(camera.up, e.key === "ArrowLeft" ? angle : -angle);
      else if (["ArrowDown", "ArrowUp"].includes(e.key))
        d.applyAxisAngle(
          new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion),
          e.key === "ArrowUp" ? angle : -angle,
        );
      else if (["+", "=", "-"].includes(e.key))
        d.multiplyScalar(e.key === "-" ? 1.15 : 1 / 1.15);
      else return;
      e.preventDefault();
      p.copy(controls.target).add(d);
      controls.update();
    };
    canvas.addEventListener("webglcontextlost", fallback, {
      signal: lifetime.signal,
    });
    stage.append(canvas);
    stage.firstElementChild.hidden = true;
    status.textContent = tr(
      "22 perde · HSS · Sürükle veya oklarla döndür. + / − ile yakınlaştır.",
      "22 frets · HSS · Drag or use arrows to rotate. + / − to zoom.",
    );
    home();
    const observer = new ResizeObserver(home);
    observer.observe(stage);
    cleanups.push(() => observer.disconnect());
  } catch {
    if (dialog.open) fallback();
  }
});
