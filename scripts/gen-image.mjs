// Local-only image generation via the OpenAI Images API.
// Usage: node scripts/gen-image.mjs "<prompt>" <out.png> [--size 1024x1024] [--model gpt-image-2] [--image in.png]
// --image edits that picture instead of generating from text.
// Reads OPENAI_API_KEY from .env.local (never bundled into the client, never printed).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function readKey() {
  let text = '';
  try {
    text = readFileSync(resolve(root, '.env.local'), 'utf8');
  } catch {
    // fall through to the error below
  }
  const line = text.split(/\r?\n/).find((l) => /^\s*OPENAI_API_KEY\s*=/.test(l));
  const key = line?.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '');
  if (!key) {
    console.error('OPENAI_API_KEY is missing: add it to .env.local (never commit it).');
    process.exit(1);
  }
  return key;
}

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  if (i === -1) return fallback;
  const [, value] = args.splice(i, 2);
  return value;
};
const size = opt('--size', '1024x1024');
const model = opt('--model', 'gpt-image-2');
const image = opt('--image', null);
const [prompt, out] = args;
if (!prompt || !out) {
  console.error('usage: node scripts/gen-image.mjs "<prompt>" <out.png> [--size 1024x1024] [--model gpt-image-2]');
  process.exit(2);
}

let res;
if (image) {
  const form = new FormData();
  form.append('model', model);
  form.append('prompt', prompt);
  form.append('size', size);
  form.append('image', new Blob([readFileSync(resolve(image))], { type: 'image/png' }), 'input.png');
  res = await fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST', headers: { Authorization: `Bearer ${readKey()}` }, body: form,
  });
} else {
  res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${readKey()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, prompt, size, n: 1 }),
  });
}
const body = await res.json();
const b64 = body.data?.[0]?.b64_json;
if (!res.ok || !b64) {
  // exitCode instead of exit(): exiting with a live fetch socket trips a libuv assert on Windows
  console.error(`image API error ${res.status}: ${body?.error?.message ?? 'no image data'}`);
  process.exitCode = 1;
} else {
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(resolve(out), Buffer.from(b64, 'base64'));
  console.log(`wrote ${out} (${model}, ${size})`);
}
