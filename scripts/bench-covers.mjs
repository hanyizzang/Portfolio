// 커버 이미지 로딩 비교: 같은 출처(현재) vs Supabase Storage.
// 실행: node scripts/bench-covers.mjs <이름=URL> [<이름=URL> ...] [--runs 10]
//   예) node scripts/bench-covers.mjs local=http://localhost:4173/Portfolio/ storage=http://localhost:4174/Portfolio/
// 매 회 브라우저를 새로 띄워 DNS·연결·HTTP 캐시가 모두 빈 상태(첫 방문)에서 잰다.
// 같은 컨텍스트에서 다시 불러 재방문(캐시)도 잰다. 조건: 제한 없음, 모바일 4G 근사(RTT 150ms, 1.6Mbps).
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const runs = Number(args[args.indexOf('--runs') + 1]) || 10;
const targets = args.filter((a) => a.includes('=')).map((a) => a.split(/=(.*)/s).slice(0, 2));
const CONDITIONS = {
  none: null,
  '4g': { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
};

// 커버 요청 타이밍은 CDP 네트워크 이벤트에서 읽음 (다른 출처라도 연결·TTFB가 다 보임).
// 시각은 모두 문서 요청 시작 기준 ms.
function recorder(cdp) {
  let doc = null;
  const req = new Map();
  cdp.on('Network.requestWillBeSent', (e) => {
    if (e.type === 'Document') { doc = e.timestamp; req.clear(); }
    if (e.request.url.includes('-cover.webp')) req.set(e.requestId, { start: e.timestamp });
  });
  cdp.on('Network.responseReceived', (e) => {
    const r = req.get(e.requestId);
    if (!r) return;
    const t = e.response.timing;
    r.cached ||= Boolean(e.response.fromDiskCache || e.response.fromMemoryCache);
    // 캐시에서 온 응답의 timing은 원래 요청 것이라 0으로 둠
    r.connect = !r.cached && t && t.connectEnd >= 0 ? t.connectEnd - Math.max(t.dnsStart, 0) : 0; // DNS+TCP+TLS
    r.ttfb = !r.cached && t ? t.receiveHeadersEnd - t.sendStart : 0;
    r.cdn = e.response.headers['cf-cache-status'] ?? e.response.headers['CF-Cache-Status'] ?? null;
  });
  cdp.on('Network.requestServedFromCache', (e) => {
    const r = req.get(e.requestId);
    if (r) r.cached = true;
  });
  cdp.on('Network.loadingFinished', (e) => {
    const r = req.get(e.requestId);
    if (r) r.end = e.timestamp;
  });
  return () => {
    const done = [...req.values()].filter((r) => r.end);
    const ms = (t) => (t - doc) * 1000;
    const max = (xs) => (xs.length ? Math.max(...xs) : null);
    return {
      count: done.length,
      first: done.length ? Math.min(...done.map((r) => ms(r.end))) : null,
      all: max(done.map((r) => ms(r.end))),
      fetch: max(done.map((r) => (r.end - r.start) * 1000)), // 요청 하나가 끝나기까지 가장 긴 것
      connect: max(done.map((r) => r.connect ?? 0)),
      ttfb: max(done.map((r) => r.ttfb ?? 0)),
      cached: done.filter((r) => r.cached).length,
      cdnHit: done.filter((r) => r.cdn === 'HIT').length,
    };
  };
}

async function once(url, cond) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  if (cond) await cdp.send('Network.emulateNetworkConditions', cond);
  const read = recorder(cdp);
  const settle = async () => {
    // 첫 화면에 보이는 커버(eager)가 다 받아질 때까지
    await page.waitForFunction(() => [...document.querySelectorAll('.wheel-cover img')].filter((i) => i.fetchPriority === 'high').every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 120000 });
    await page.waitForTimeout(800);
    const r = read();
    r.load = await page.evaluate(() => performance.getEntriesByType('navigation')[0].loadEventEnd);
    return r;
  };
  await page.goto(`${url}#works`, { waitUntil: 'load', timeout: 120000 });
  const cold = await settle();
  await page.reload({ waitUntil: 'load', timeout: 120000 });
  const warm = await settle();
  await browser.close();
  return { cold, warm };
}

const median = (xs) => {
  const s = xs.filter((x) => x != null).sort((a, b) => a - b);
  return s.length ? Math.round(s[Math.floor((s.length - 1) / 2)]) : null;
};

const results = {};
for (const [condName, cond] of Object.entries(CONDITIONS)) {
  for (let i = 0; i < runs; i++) {
    // 순서 편향을 줄이려고 매 회 대상 순서를 번갈아 바꿈
    for (const [name, url] of i % 2 ? [...targets].reverse() : targets) {
      const r = await once(url, cond);
      ((results[condName] ??= {})[name] ??= []).push(r);
      process.stderr.write('.');
    }
  }
}
process.stderr.write('\n');

const rows = [];
for (const [condName, byTarget] of Object.entries(results)) {
  for (const [name, list] of Object.entries(byTarget)) {
    for (const visit of ['cold', 'warm']) {
      const v = list.map((r) => r[visit]);
      rows.push({
        condition: condName, target: name, visit,
        firstCoverMs: median(v.map((x) => x.first)),
        coversDoneMs: median(v.map((x) => x.all)),
        fetchMs: median(v.map((x) => x.fetch)),
        connectMs: median(v.map((x) => x.connect)),
        ttfbMs: median(v.map((x) => x.ttfb)),
        cdnHit: median(v.map((x) => x.cdnHit)),
        loadEventMs: median(v.map((x) => x.load)),
        cachedCovers: median(v.map((x) => x.cached)),
        covers: median(v.map((x) => x.count)),
      });
    }
  }
}
console.table(rows);
console.log(JSON.stringify({ runs, rows }));
