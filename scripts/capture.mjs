// 확인용 캡처: 시계가 준비된 뒤 화면별로 찍는다. 개발 서버가 떠 있어야 함.
//   node scripts/capture.mjs [기준 URL] [이름 접두어]
//   예: node scripts/capture.mjs http://localhost:5173/Portfolio/ 2026-12-11_v3
// 결과는 captures/<접두어>-<화면>-<desktop|mobile>.png (gitignore됨)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5173/Portfolio/';
const prefix = process.argv[3] ?? new Date().toISOString().slice(0, 10);
const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const settle = 4500; // 연출과 스크롤이 가라앉는 시간

// 연락처 구간 안에서의 스크롤 위치 (뷰포트 높이 단위)
const toContact = (p) => (page) => page.evaluate((k) => {
  const c = document.getElementById('contact');
  window.scrollTo(0, c.offsetTop + innerHeight * k);
}, p);

// [화면 이름, 준비 동작]. 모두 첫 화면에서 시작해 용두를 누른 뒤 이동.
const SHOTS = [
  ['gate', null],
  ['home', async () => {}],
  ['works', (page) => page.evaluate(() => window.__debug.wheel.goTo(2))],
  ['about', (page) => page.evaluate(() => window.scrollTo(0, document.getElementById('about').offsetTop))],
  ['contact', toContact(0.2)],
  ['end', toContact(2)],
];

mkdirSync('captures', { recursive: true });
// 실제 GPU 사용 (소프트웨어 렌더링은 시계 로드가 10배쯤 느림)
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [device, viewport] of Object.entries(SIZES)) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const shoot = async (name) => {
    await page.waitForTimeout(settle);
    const file = `captures/${prefix}-${name}-${device}.png`;
    await page.screenshot({ path: file });
    console.log(file);
  };
  await page.goto(`${base}?debug`);
  await page.waitForSelector('[data-gate]:enabled', { timeout: 90000 });
  for (const [name, prepare] of SHOTS) {
    if (prepare) {
      if (await page.locator('html.is-gate').count()) await page.click('[data-gate]');
      await prepare(page);
    }
    await shoot(name);
  }
  await page.goto(`${base}work/soom-skincare/?debug`);
  await shoot('case');
  await page.close();
}
await browser.close();
