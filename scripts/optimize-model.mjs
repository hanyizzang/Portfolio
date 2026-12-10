// node scripts/optimize-model.mjs <in.glb>  →  public/models/watch.glb
// webp textures, geometry uncompressed (quantization would move the pivots; geometry is small).
import { execFileSync } from 'node:child_process';
import { statSync, mkdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { REQUIRED_NODES } from '../src/three/watch.js';

const input = process.argv[2];
if (!input) {
  console.error('usage: node scripts/optimize-model.mjs <in.glb>');
  process.exit(1);
}
const out = 'public/models/watch.glb';
mkdirSync('public/models', { recursive: true });

// Keep the node graph intact: names and pivots are the contract (spec §9).
execFileSync('npx', [
  'gltf-transform', 'optimize', input, out,
  '--compress', 'false', // meshopt quantization rewrites node transforms and breaks the Lid/hand pivots
  '--texture-compress', 'webp',
  '--texture-size', '4096', // photo-matched dial and bezel strip (budget lifted 2026-12-10)
  '--flatten', 'false', '--join', 'false', '--instance', 'false',
  '--palette', 'false', '--simplify', 'false', '--prune', 'false',
], { stdio: 'inherit', shell: process.platform === 'win32' });

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(out);
const names = new Set(doc.getRoot().listNodes().map((n) => n.getName()));
const missing = REQUIRED_NODES.filter((n) => !names.has(n));
let tris = 0;
for (const mesh of doc.getRoot().listMeshes()) {
  for (const p of mesh.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
}
const mb = (f) => (statSync(f).size / 1048576).toFixed(2);
console.log(`size: ${mb(input)} MB → ${mb(out)} MB`);
console.log(`tris: ${tris}`);
console.log(`missing nodes: ${missing.length ? missing.join(', ') : 'none'}`);
if (missing.length || tris > 600000 || statSync(out).size > 20 * 1048576) process.exit(1);
