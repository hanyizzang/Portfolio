// 임시 작업물 이미지 생성 (OpenAI Images API). 실제 작업물을 받으면 public/works/를 교체하고 이 파일은 지워도 됨.
// Usage: node scripts/gen-works.mjs [slug ...]   (이미 있는 파일은 건너뜀, --force로 다시 생성)
// OPENAI_API_KEY는 .env.local에서만 읽음. 키 값은 출력하지 않음.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = (() => { try { return readFileSync(resolve(root, '.env.local'), 'utf8'); } catch { return ''; } })();
const key = env.split(/\r?\n/).find((l) => /^\s*OPENAI_API_KEY\s*=/.test(l))?.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '');
if (!key) {
  console.error('OPENAI_API_KEY is missing: add it to .env.local (never commit it).');
  process.exit(1);
}

const LOOK = 'High-end design portfolio photograph, soft diffused studio daylight, gentle realistic shadows, crisp focus, natural colour, no people, no hands, no watermark.';
const WIDE = '1536x1024';
const TALL = '1024x1536';

const JOBS = [
  // Dalmuri Tea: 전통차 패키지
  ['dalmuri-tea/cover', WIDE, `Studio product photograph of a premium Korean tea brand packaging family named "DALMURI": three cylindrical matte tea tins in deep indigo, pale celadon green and warm ivory, each with a minimal thin-line moon halo emblem and small crisp serif label, plus two slim paper tea boxes, arranged at eye level on a light neutral gray seamless backdrop with a few loose tea leaves. ${LOOK}`],
  ['dalmuri-tea/detail-1', WIDE, `Macro close-up of the lid and paper label of a deep indigo matte tea tin for the tea brand "DALMURI": blind-embossed moon halo emblem, fine silver foil line work, textured uncoated label paper, shallow depth of field, light neutral gray background. ${LOOK}`],
  ['dalmuri-tea/detail-2', WIDE, `Top-down flat lay of an opened gift box for the tea brand "DALMURI": three small tea tins nested in a molded ivory paper tray, a folded leaflet with thin-line moon phase illustrations, indigo paper sleeve beside it, on a light neutral gray surface. ${LOOK}`],
  // Onda Bank: 모바일 뱅킹 앱
  ['onda-bank/cover', WIDE, `Design portfolio presentation of a mobile banking app called "Onda": three modern smartphones floating side by side at a slight angle on a soft light gray background, screens showing a clean minimal UI with a cobalt blue accent: an account balance home screen with large numerals, a money transfer screen with a number keypad, and a monthly spending chart. Generous white space, rounded cards, sharp legible interface. Soft realistic shadows, no hands, no people, no watermark.`],
  ['onda-bank/detail-1', WIDE, `Flat design system overview board for a mobile banking app called "Onda": tidy grid of UI components on a light gray canvas, cobalt blue and neutral colour swatches, a type scale specimen, buttons in several states, input fields, icon set, account cards and a small line chart. Clean vector interface style, orderly spacing, no people, no watermark.`],
  ['onda-bank/detail-2', TALL, `A single modern smartphone standing upright on a light gray seamless backdrop, screen showing the "Onda" banking app transfer confirmation screen: large amount in the middle, recipient card, a wide cobalt blue confirm button, minimal clean UI. ${LOOK}`],
  // Soom Skincare: 비건 스킨케어 패키지
  ['soom-skincare/cover', TALL, `Studio product photograph of a vegan skincare line named "SOOM": two frosted glass bottles and a low jar with matte sage green caps, beside their embossed off-white paper cartons with small restrained sans-serif typography, standing on a pale stone block against a light neutral gray seamless backdrop. ${LOOK}`],
  ['soom-skincare/detail-1', WIDE, `Close-up of embossed off-white paper skincare cartons for the brand "SOOM" stacked at angles: blind-embossed circular breath mark, tiny sage green typography, visible soft paper fibre texture, raking side light, light gray background. ${LOOK}`],
  ['soom-skincare/detail-2', WIDE, `Flat lay of unfolded packaging dielines and printed colour proofs for a skincare brand "SOOM" on a light gray desk: an unfolded carton template with crease lines, sage green and off-white paper swatches, a pencil and a steel ruler. ${LOOK}`],
  // Mokryeon Bakery: 베이커리 브랜드
  ['mokryeon-bakery/cover', WIDE, `Top-down flat lay of a neighbourhood bakery brand identity kit named "Mokryeon": a kraft paper bag, a butter yellow pastry box with a simple magnolia flower line illustration, round stickers, a paper coffee cup, a stamped loyalty card and business cards in butter yellow and deep brown, neatly arranged on a light neutral gray surface. ${LOOK}`],
  ['mokryeon-bakery/detail-1', WIDE, `Close-up of a butter yellow pastry box tied with brown paper tape and sealed with a round sticker showing a magnolia flower line mark for the bakery "Mokryeon", a croissant partly visible beside it, light neutral gray background. ${LOOK}`],
  ['mokryeon-bakery/detail-2', TALL, `A kraft paper bakery bag with twisted paper handles standing upright, printed with a large deep brown magnolia flower line illustration and the small word "Mokryeon", light neutral gray seamless backdrop. ${LOOK}`],
  // Haru Planner: 일정 관리 웹 서비스
  ['haru-planner/cover', WIDE, `Design portfolio presentation of a web app called "Haru": a clean browser window mockup floating on a soft light gray background showing a weekly planner interface: left sidebar, seven day columns with rounded task cards, soft coral accent colour, lots of white space, legible minimal typography. Soft shadow under the window, no people, no watermark.`],
  ['haru-planner/detail-1', WIDE, `Design portfolio board showing responsive layouts of a planner web app called "Haru": one tablet screen and two phone screens side by side on a light gray background, showing a day agenda view, a task detail sheet and a month calendar, soft coral accent, clean minimal UI, soft shadows, no people, no watermark.`],
  ['haru-planner/detail-2', WIDE, `Flat board of low fidelity wireframes and user flow diagram for a planner web app: gray boxes, arrows connecting screens, a few coral sticky notes, arranged in tidy rows on a light gray canvas, clean vector style, no people, no watermark.`],
  // Noir Roastery: 커피 패키지
  ['noir-roastery/cover', TALL, `Studio product photograph of specialty coffee packaging for a roastery named "NOIR": two matte black stand-up coffee bags and a small black tin with copper foil typographic labels, standing on a dark charcoal surface against a mid gray seamless backdrop, a few roasted coffee beans in front, moody side light with soft copper reflections. ${LOOK}`],
  ['noir-roastery/detail-1', WIDE, `Macro close-up of a matte black coffee bag label for the roastery "NOIR": copper foil lettering catching the light, tiny roast scale diagram, fine paper texture, shallow depth of field, dark charcoal background. ${LOOK}`],
  ['noir-roastery/detail-2', WIDE, `Row of five matte black coffee bags for the roastery "NOIR" seen straight on, each with a different coloured small label stripe (copper, ochre, brick red, olive, slate blue) marking the bean origin, on a charcoal shelf against a mid gray wall. ${LOOK}`],
];

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));
const jobs = JOBS.filter(([name]) => !only.length || only.some((s) => name.startsWith(s)));

async function run([name, size, prompt]) {
  const out = resolve(root, 'public/works', `${name}.webp`);
  if (existsSync(out) && !force) return console.log(`skip ${name}`);
  for (const model of ['gpt-image-2', 'gpt-image-1']) {
    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, size, n: 1, quality: 'medium', output_format: 'webp', output_compression: 82 }),
    });
    const body = await res.json().catch(() => ({}));
    const b64 = body.data?.[0]?.b64_json;
    if (res.ok && b64) {
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, Buffer.from(b64, 'base64'));
      return console.log(`wrote ${name} (${model}, ${size})`);
    }
    console.error(`${name}: ${model} failed ${res.status}: ${body?.error?.message ?? 'no image data'}`);
    if (res.status !== 404 && res.status !== 400) break; // 모델 문제가 아니면 다른 모델로 재시도하지 않음
  }
  process.exitCode = 1;
}

// 동시에 3개씩
const queue = [...jobs];
await Promise.all(Array.from({ length: 3 }, async () => {
  while (queue.length) await run(queue.shift());
}));
