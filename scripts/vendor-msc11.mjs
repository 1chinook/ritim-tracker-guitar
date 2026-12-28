// npm install --prefix node_modules/msc-viewer-build --no-save three@0.180.0 esbuild@0.25.12
import { build } from "../node_modules/msc-viewer-build/node_modules/esbuild/lib/main.js";
import { copyFile } from "node:fs/promises";
import { resolve } from "node:path";

const base = resolve("node_modules/msc-viewer-build");
await build({
  stdin: {
    contents: `
      export { Box3, Vector3, WebGLRenderer, PerspectiveCamera, Scene, DirectionalLight,
        HemisphereLight, PMREMGenerator, AgXToneMapping } from 'three';
      export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
      export { OrbitControls } from 'three/addons/controls/OrbitControls.js';
      export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
    `,
    resolveDir: base,
  },
  outfile: "dist/vendor/msc11/three.js",
  format: "esm",
  bundle: true,
  minify: true,
});
await copyFile(
  resolve(base, "node_modules/three/LICENSE"),
  "dist/vendor/msc11/LICENSE",
);
