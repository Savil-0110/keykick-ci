// Воспроизводимый стенд замера скорости релизной сборки keykick (074 Т11, Момент 30).
// Запуск: node tools/perf/bench.mjs [--skip-build]
// Собирает vite build → dist/, поднимает локальный HTTP-сервер с gzip под /keykick/ на 127.0.0.1:0,
// прогоняет 3 профиля сети (10 / 20 / ∞ Мбит/с) × 3 сценария (Холодный, Тёплый F5, SPA-переходы)
// и записывает отчёт в docs/analysis/perf/2026-12-cycle6-perf.md.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { launchChrome } from '../lib/chrome.mjs';
import { runBinSync } from '../lib/exec.mjs';
import { attachCdpMetrics, collectSample, installPerfProbe, NET_PROFILES } from './metrics.mjs';
import { buildMarkdownReport, fmtBytes, fmtMs } from './report.mjs';
import { startPerfServer } from './server.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = join(REPO, 'dist');
const REPORT_PATH = join(REPO, 'docs', 'analysis', 'perf', '2026-12-cycle6-perf.md');
const VIEWPORT = { width: 1280, height: 800 };

/** Рекурсивно собирает статистику файлов в dist/. */
function inspectDist(rootDir) {
  let fileCount = 0;
  let totalBytes = 0;
  let assetsRawBytes = 0;
  let assetsGzipBytes = 0;

  function walk(dir, relPrefix) {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, ent.name);
      const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        walk(full, rel);
        continue;
      }
      const size = statSync(full).size;
      fileCount++;
      totalBytes += size;
      if (rel.startsWith('assets/') && ['.js', '.css'].includes(extname(ent.name))) {
        const raw = readFileSync(full);
        assetsRawBytes += raw.length;
        assetsGzipBytes += gzipSync(raw, { level: 6 }).length;
      }
    }
  }
  walk(rootDir, '');
  return { fileCount, totalBytes, assetsRawBytes, assetsGzipBytes };
}

/** Собирает релизную сборку dist/ через vite build (без избыточного холодного vue-tsc). */
function runBuild() {
  console.log('[perf] Сборка релизной версии: vite build → dist/ …');
  const res = runBinSync('vite', ['build'], {
    cwd: REPO,
    stdio: 'inherit',
  });
  if (res.status !== 0) throw new Error(`vite build завершился с кодом ${res.status}`);
}

/** Возвращает короткий хэш текущего коммита. */
function gitCommit() {
  const r = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: REPO, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : 'unknown';
}

/** Ждёт загрузки шрифтов, видимых изображений и двух кадров отрисовки. */
async function waitVisualReady(page) {
  await page.evaluate(async () => {
    try {
      await document.fonts.ready;
    } catch {}
    const imgs = Array.from(document.querySelectorAll('img')).filter((img) => {
      const st = getComputedStyle(img);
      return st.display !== 'none' && st.visibility !== 'hidden' && img.getAttribute('src');
    });
    await Promise.all(
      imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise((done) => {
          const timer = setTimeout(done, 4000);
          const fin = () => {
            clearTimeout(timer);
            done();
          };
          img.addEventListener('load', fin, { once: true });
          img.addEventListener('error', fin, { once: true });
        });
      }),
    );
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

/**
 * Создаёт эталонный зрелый профиль (урок 10, 1+ матч сегодня, открыты Школа, База, Мини-футбол,
 * показанные комиксы/видео/газеты) через штатный первый запуск и возвращает снимок localStorage.
 */
async function buildMatureSeed(browser, baseUrl) {
  const lessonsJson = JSON.parse(
    readFileSync(join(REPO, 'src', 'content', 'packs', 'ru.yard', 'lessons.json'), 'utf8'),
  );
  const order = lessonsJson.order;
  const today = new Date().toISOString().slice(0, 10);

  const ctx = await browser.newContext({ viewport: VIEWPORT });
  const page = await ctx.newPage();
  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Начать' }).click();
    await page.waitForURL(/#\/start/);
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await page.getByRole('button', { name: 'Выбрать' }).click();
    await page.getByRole('button', { name: 'Дальше' }).click();
    await page.waitForURL(/#\/home/);
    const skip = page.getByRole('button', { name: 'Пропустить' });
    if (await skip.isVisible({ timeout: 2000 }).catch(() => false)) {
      await skip.click();
    }
    await page.waitForTimeout(200);

    const seed = await page.evaluate(
      ({ orderIds, dayStr }) => {
        const dump = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k) dump[k] = localStorage.getItem(k);
        }
        const playerKey = Object.keys(dump).find((k) => /player\.p[0-9a-f]+$/.test(k));
        if (!playerKey) throw new Error('Не найден ключ игрока после первого запуска');
        const env = JSON.parse(dump[playerKey]);

        // Поднимаем прогресс до урока 10, чтобы были открыты Школа, База и Мини-футбол.
        const doneLessons = {};
        for (let i = 0; i < 9; i++) {
          doneLessons[orderIds[i]] = {
            stars: 2,
            best: 110,
            tries: 1,
            bestAcc: 970,
            fails: 0,
            done: dayStr,
          };
        }
        if (env.sections['course:ru']) {
          env.sections['course:ru'].data = {
            ...env.sections['course:ru'].data,
            current: orderIds[9],
            lessons: doneLessons,
          };
        }
        if (env.sections.day) {
          env.sections.day.data = {
            ...env.sections.day.data,
            played: 9,
            days: 3,
            today: dayStr,
            todayN: 2,
            last: Date.now() - 60_000,
          };
        }
        if (env.sections.stadium) {
          env.sections.stadium.data = {
            ...env.sections.stadium.data,
            fans: 420,
            goals: 18,
            goldSeen: 0,
          };
        }
        if (env.sections.story) {
          env.sections.story.data = {
            ...env.sections.story.data,
            comics: { intro: 0, group: 2 },
            videos: { '1': 1 },
            papers: { '1': { day: 1, shown: true }, '2': { day: 2, shown: true } },
            adviceDay: 3,
            tiredDay: 0,
          };
        }
        if (env.sections.school) {
          env.sections.school.data = {
            ...env.sections.school.data,
            grade: 3,
          };
        }
        if (env.sections.base) {
          env.sections.base.data = {
            ...env.sections.base.data,
            day: dayStr,
          };
        }
        env.rev = (env.rev ?? 0) + 1;
        dump[playerKey] = JSON.stringify(env);
        return dump;
      },
      { orderIds: order, dayStr: today },
    );
    return seed;
  } finally {
    await ctx.close();
  }
}

/** Выполняет замер одного SPA-перехода: сброс окна, действие, ожидание готовности, сбор метрик. */
async function measureSpaStep(page, cdp, label, action, waitReady) {
  cdp.resetWindow();
  const since = await page.evaluate(() => performance.now());
  const t0 = performance.now();
  await action();
  await waitReady();
  await waitVisualReady(page);
  const wallMs = performance.now() - t0;
  const sample = await collectSample(page, cdp, since, wallMs);
  return { label, sample };
}

/** Прогоняет все 3 сценария для одного профиля сети. */
async function runProfile(browser, baseUrl, profile, matureSeed) {
  console.log(`[perf] Профиль: ${profile.title} …`);

  // --- Сценарий 1а: Холодный первый вход (/keykick/ → Заставка #/), пустые кэш + IDB + localStorage ---
  let coldSplash;
  {
    const ctx = await browser.newContext({ viewport: VIEWPORT });
    await installPerfProbe(ctx);
    const page = await ctx.newPage();
    const cdp = await attachCdpMetrics(ctx, page, profile);
    cdp.resetWindow();
    const t0 = performance.now();
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Начать' }).waitFor({ state: 'visible', timeout: 30_000 });
    await waitVisualReady(page);
    const wallMs = performance.now() - t0;
    coldSplash = await collectSample(page, cdp, 0, wallMs);
    await ctx.close();
  }

  // --- Сценарий 1б: Холодный старт → Дом (#/home), пустые HTTP-кэш и IndexedDB ---
  const ctx = await browser.newContext({ viewport: VIEWPORT });
  await installPerfProbe(ctx);
  await ctx.addInitScript(
    ({ seed, flag }) => {
      if (sessionStorage.getItem(flag)) return;
      sessionStorage.setItem(flag, '1');
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
    },
    { seed: matureSeed, flag: '__kk_perf_seeded' },
  );

  const page = await ctx.newPage();
  const cdp = await attachCdpMetrics(ctx, page, profile);

  let coldHome;
  let warmF5;
  const spa = [];
  try {
    // 1б. Холодный вход на Дом.
    cdp.resetWindow();
    const tCold = performance.now();
    await page.goto(`${baseUrl}#/home`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Раздевалка' }).waitFor({ state: 'visible', timeout: 30_000 });
    await waitVisualReady(page);
    const coldMs = performance.now() - tCold;
    coldHome = await collectSample(page, cdp, 0, coldMs);

    // Даём завершиться возможным отложенным фоновым задачам до F5, чтобы тёплый кэш был честным.
    await page.waitForTimeout(400);

    // --- Сценарий 2: Тёплый старт F5 (#/home) с тёплым HTTP-кэшем и IndexedDB ---
    cdp.resetWindow();
    const tWarm = performance.now();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Раздевалка' }).waitFor({ state: 'visible', timeout: 30_000 });
    await waitVisualReady(page);
    const warmMs = performance.now() - tWarm;
    warmF5 = await collectSample(page, cdp, 0, warmMs);

    // --- Сценарий 3: Внутренние переходы SPA ---
    // 3.1. Дом → Карта
    spa.push(
      await measureSpaStep(
        page,
        cdp,
        'Дом → Карта',
        async () => {
          await page.getByRole('button', { name: 'Карта' }).click();
        },
        async () => {
          await page.waitForURL(/#\/map/, { timeout: 20_000 });
          await page.locator('.map-stage, svg').first().waitFor({ state: 'visible', timeout: 20_000 });
        },
      ),
    );

    // 3.2. Карта → Автобус/Матч (нажимаем главную кнопку «На матч» на Карте; если едет автобус — ждём открытия экрана матча)
    spa.push(
      await measureSpaStep(
        page,
        cdp,
        'Карта → Автобус/Матч',
        async () => {
          const goBtn = page.getByRole('button', { name: /На матч|Играть/i }).first();
          await goBtn.click();
          // Если появился этап поездки автобуса с повторной кнопкой — нажимаем Enter/кнопку, иначе ждём #/match.
          await page.waitForURL(/#\/match/, { timeout: 25_000 });
        },
        async () => {
          await page.waitForURL(/#\/match/, { timeout: 25_000 });
          await page.locator('button:visible').first().waitFor({ state: 'visible', timeout: 20_000 });
        },
      ),
    );

    // 3.3. Матч → База (через переход на #/base, проверяем готовность карточек Базы)
    spa.push(
      await measureSpaStep(
        page,
        cdp,
        'Матч → База',
        async () => {
          await page.evaluate(() => {
            window.location.hash = '#/base';
          });
        },
        async () => {
          await page.waitForURL(/#\/base$/, { timeout: 20_000 });
          await page.getByText('Мини-футбол').first().waitFor({ state: 'visible', timeout: 20_000 });
        },
      ),
    );

    // 3.4. База → Мини-игра («Мини-футбол» #/base/mini)
    spa.push(
      await measureSpaStep(
        page,
        cdp,
        'База → Мини-игра (Мини-футбол)',
        async () => {
          await page.evaluate(() => {
            window.location.hash = '#/base/mini';
          });
        },
        async () => {
          await page.waitForURL(/#\/base\/mini/, { timeout: 20_000 });
          await page.locator('button:visible').first().waitFor({ state: 'visible', timeout: 20_000 });
        },
      ),
    );

    // 3.5. Мини-игра → Школа (#/school)
    spa.push(
      await measureSpaStep(
        page,
        cdp,
        'Мини-игра → Школа',
        async () => {
          await page.evaluate(() => {
            window.location.hash = '#/school';
          });
        },
        async () => {
          await page.waitForURL(/#\/school/, { timeout: 20_000 });
          await page.getByText(/Тур/i).first().waitFor({ state: 'visible', timeout: 20_000 });
        },
      ),
    );
  } finally {
    await ctx.close();
  }

  console.log(
    `[perf]   Холодный Дом: ${fmtMs(coldHome.wallMs)} (${fmtBytes(coldHome.transferBytes)}), F5: ${fmtMs(warmF5.wallMs)} (${fmtBytes(warmF5.transferBytes)})`,
  );

  return {
    id: profile.id,
    title: profile.title,
    short: profile.short,
    coldSplash,
    coldHome,
    warmF5,
    spa,
  };
}

/** Подсчитывает ошибки по всем замерам. */
function collectErrors(profiles) {
  const consoleList = [];
  const pageList = [];
  const failedList = [];

  for (const p of profiles) {
    const samples = [
      [`${p.short} / Холодная заставка`, p.coldSplash],
      [`${p.short} / Холодный Дом`, p.coldHome],
      [`${p.short} / Тёплый F5`, p.warmF5],
      ...p.spa.map((s) => [`${p.short} / ${s.label}`, s.sample]),
    ];
    for (const [where, s] of samples) {
      for (const e of s.consoleErrors) consoleList.push(`${where}: ${e}`);
      for (const e of s.pageErrors) pageList.push(`${where}: ${e}`);
      for (const f of s.failed) failedList.push(`${where}: ${f.url} (${f.errorText})`);
    }
  }
  return {
    console: consoleList.length,
    page: pageList.length,
    failed: failedList.length,
    consoleList,
    pageList,
    failedList,
  };
}

async function main() {
  const skipBuild = process.argv.includes('--skip-build');
  if (!skipBuild || !existsSync(join(DIST, 'index.html'))) {
    runBuild();
  }

  const build = inspectDist(DIST);
  const srv = await startPerfServer(DIST);
  console.log(`[perf] Сервер поднят: ${srv.baseUrl}`);

  const browser = await launchChrome();
  try {
    const matureSeed = await buildMatureSeed(browser, srv.baseUrl);
    const profiles = [];
    for (const prof of NET_PROFILES) {
      profiles.push(await runProfile(browser, srv.baseUrl, prof, matureSeed));
    }

    const errors = collectErrors(profiles);
    const results = {
      meta: {
        date: new Date().toISOString().slice(0, 10),
        commit: gitCommit(),
        platform: `${process.platform} (${process.arch})`,
        node: process.version,
        port: srv.port,
      },
      build,
      errors,
      profiles,
    };

    mkdirSync(dirname(REPORT_PATH), { recursive: true });
    writeFileSync(REPORT_PATH, buildMarkdownReport(results), 'utf8');
    console.log(`[perf] Отчёт записан: ${REPORT_PATH}`);

    if (process.platform === 'win32' && existsSync('R:\\Temp')) {
      writeFileSync('R:\\Temp\\kk-perf-results.json', JSON.stringify(results, null, 2), 'utf8');
    }

    if (errors.console > 0 || errors.page > 0 || errors.failed > 0) {
      console.error('[perf] Обнаружены ошибки во время прогона:');
      for (const e of [...errors.consoleList, ...errors.pageList, ...errors.failedList]) {
        console.error(`  - ${e}`);
      }
      process.exitCode = 1;
    } else {
      console.log('[perf] Прогон чистый: 0 ошибок консоли, 0 pageerror, 0 упавших сетевых запросов.');
    }
  } finally {
    await browser.close();
    await srv.close();
  }
}

main().catch((err) => {
  console.error('[perf] Сбой стенда:', err);
  process.exit(1);
});
