// Генератор Markdown-отчёта производительности (docs/analysis/perf/2026-12-cycle6-perf.md).

const NORM_TIME_MS = 5000;
const NORM_BYTES = 1.5 * 1024 * 1024;

/** Форматирует байты в КБ или МБ по-русски. */
export function fmtBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} МБ`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} КБ`;
  return `${bytes} Б`;
}

/** Форматирует миллисекунды в мс или с. */
export function fmtMs(ms) {
  if (ms === null || ms === undefined) return '—';
  if (ms >= 1000) return `${(ms / 1000).toFixed(2).replace('.', ',')} с`;
  return `${Math.round(ms)} мс`;
}

/** Собирает топ-N самых тяжёлых уникальных ресурсов из массива ресурсов. */
function topResources(resources, limit = 10) {
  const byPath = new Map();
  for (const r of resources) {
    if (r.transferBytes <= 0) continue;
    const prev = byPath.get(r.path);
    if (!prev || r.transferBytes > prev.transferBytes) byPath.set(r.path, r);
  }
  return Array.from(byPath.values())
    .sort((a, b) => b.transferBytes - a.transferBytes)
    .slice(0, limit);
}

/** Генерирует предметные рекомендации на основе реальных замеров. */
function buildRecommendations(results, coldHome10, topCold, topAll) {
  const lines = [];
  const homeBytes = coldHome10.transferBytes;
  const homeMs = coldHome10.wallMs;

  if (homeBytes > NORM_BYTES) {
    const over = fmtBytes(homeBytes - NORM_BYTES);
    lines.push(
      `1. **Снизить сетевой вес холодного входа на Дом (перевес ${over} относительно 1,50 МБ из 059-В8):** главные вкладчики — \`${topCold.slice(0, 3).map((r) => `${r.path} (${fmtBytes(r.transferBytes)})`).join('`, `')}\`. Проверить ленивую подгрузку некритичных слоёв и повторное сжатие крупных WebP-фонов (q=78–82 вместо lossless/high).`,
    );
  } else {
    lines.push(
      `1. **Сетевой вес холодного Дома укладывается в норматив 059-В8 (${fmtBytes(homeBytes)} ≤ 1,50 МБ):** зафиксировать этот потолок как контрольную точку; при добавлении новых слоёв сцены следить за топ-3 ресурсами (\`${topCold.slice(0, 3).map((r) => `${r.path} — ${fmtBytes(r.transferBytes)}`).join('`, `')}\`).`,
    );
  }

  if (homeMs > NORM_TIME_MS) {
    lines.push(
      `2. **Ускорить холодный старт на 10 Мбит/с (${fmtMs(homeMs)} > 5,00 с):** разбить критический путь — сеть занимает ${fmtMs(coldHome10.netMs)}, CPU/рендер ${fmtMs(coldHome10.cpuMs)} (TBT ${fmtMs(coldHome10.tbtMs)}). Добавить \`<link rel="preload">\` для главного фона и основного шрифта, а тяжёлую перекраску \`canvas\` перенести на \`requestIdleCallback\` / Web Worker.`,
    );
  } else {
    lines.push(
      `2. **Время холодного старта до Дома на 10 Мбит/с укладывается в норматив 059-В8 (${fmtMs(homeMs)} ≤ 5,00 с):** запас составляет ${fmtMs(NORM_TIME_MS - homeMs)}.`,
    );
  }

  // Находим самый тяжёлый переход SPA на 10 Мбит/с и на ∞.
  const prof10 = results.profiles.find((p) => p.id === '10mbps');
  const profInf = results.profiles.find((p) => p.id === 'unlimited');
  const slowestSpa10 = prof10.spa.slice().sort((a, b) => b.sample.wallMs - a.sample.wallMs)[0];
  const maxLtStep = profInf.spa
    .concat([
      { label: 'Холодный Дом', sample: profInf.coldHome },
      { label: 'Тёплый F5', sample: profInf.warmF5 },
    ])
    .sort((a, b) => b.sample.maxLongTaskMs - a.sample.maxLongTaskMs)[0];

  if (slowestSpa10) {
    lines.push(
      `3. **Самый длинный переход на 10 Мбит/с — «${slowestSpa10.label}» (${fmtMs(slowestSpa10.sample.wallMs)}, сеть ${fmtBytes(slowestSpa10.sample.transferBytes)}, ${slowestSpa10.sample.networkRequests} сетевых запр.):** основную часть времени (~5 с) занимает штатная анимация поездки автобуса (идёт и на профиле ∞: ${fmtMs(profInf.spa.find((s) => s.label === slowestSpa10.label)?.sample.wallMs)}), но сетевой всплеск ${fmtBytes(slowestSpa10.sample.transferBytes)} (главным образом музыка \`.ogg\`) стоит отдавать фоново после старта экрана.`,
    );
  }

  const tasksOnHome = topCold.find((r) => /\/assets\/tasks-.*\.js$/.test(r.path));
  if (tasksOnHome) {
    lines.push(
      `4. **Банк олимпиадных задач в критическом пути Дома:** чанк \`${tasksOnHome.path}\` (${fmtBytes(tasksOnHome.transferBytes)} gzip) загружается уже на холодном входе \`#/home\`, хотя требуется только в Школе и на пенальти. Вынесение его в динамический \`import()\` сразу срежет ~${fmtBytes(tasksOnHome.transferBytes)} с холодного старта Дома и ~150–200 мс на 10 Мбит/с.`,
    );
  }

  if (maxLtStep && maxLtStep.sample.maxLongTaskMs > 50) {
    lines.push(
      `5. **Длинные задачи основного потока (Long Tasks > 50 мс):** пик на локальном профиле ∞ зафиксирован на шаге «${maxLtStep.label}» — ${fmtMs(maxLtStep.sample.maxLongTaskMs)} (TBT ${fmtMs(maxLtStep.sample.tbtMs)}, задач > 50 мс: ${maxLtStep.sample.longTaskCount}). Проверить синхронную перекраску спрайтов формы на \`canvas\` и декодирование WebP через \`img.decode()\` без блокировки кадра.`,
    );
  } else {
    lines.push(
      '5. **Главный поток свободен от длинных блокировок:** на профиле ∞ не зафиксировано существенных Long Tasks > 50 мс.',
    );
  }

  const topHeavyAll = topAll.filter((r) => r.transferBytes >= 150 * 1024);
  if (topHeavyAll.length > 0) {
    lines.push(
      `6. **Крупные ресурсы > 150 КБ по всей цепочке SPA (${topHeavyAll.length} шт.):** \`${topHeavyAll.slice(0, 4).map((r) => `${r.path} (${fmtBytes(r.transferBytes)})`).join('`, `')}\` — кандидаты на адаптивное сжатие (битрейт \`.ogg\` 64–80 кбит/с, WebP q=78–82) или отложенную загрузку.`,
    );
  }

  return lines.join('\n');
}

/** Собирает полный текст отчёта в формате Markdown. */
export function buildMarkdownReport(results) {
  const p10 = results.profiles.find((p) => p.id === '10mbps');
  const p20 = results.profiles.find((p) => p.id === '20mbps');
  const pInf = results.profiles.find((p) => p.id === 'unlimited');

  const timeOk = p10.coldHome.wallMs <= NORM_TIME_MS;
  const bytesOk = p10.coldHome.transferBytes <= NORM_BYTES;
  const normStatus = timeOk && bytesOk ? 'ВЫПОЛНЕН' : 'ТРЕБУЕТ ВНИМАНИЯ';

  const lines = [];
  lines.push('# Замер скорости загрузки и переходов SPA — Мега-цикл 6 (Момент 30)');
  lines.push('');
  lines.push(`- **Дата прогона:** ${results.meta.date}`);
  lines.push(`- **Коммит:** \`${results.meta.commit}\``);
  lines.push(`- **Стенд:** \`node tools/perf/bench.mjs\` (релизная сборка \`vite build\` → \`dist/\`, встроенный HTTP-сервер с \`gzip\`, \`ETag/304\`, \`Cache-Control\`, префикс \`/keykick/\`, порт \`127.0.0.1:${results.meta.port}\`)`);
  lines.push(`- **Среда:** ${results.meta.platform}, Node ${results.meta.node}, headless Chrome (Playwright + CDP \`Network.emulateNetworkConditions\`), окно \`1280×800\``);
  lines.push(`- **Сборка \`dist/\`:** всего файлов ${results.build.fileCount}, общий размер на диске ${fmtBytes(results.build.totalBytes)}, \`assets/\` (JS+CSS) — ${fmtBytes(results.build.assetsRawBytes)} сырых / ${fmtBytes(results.build.assetsGzipBytes)} gzip`);
  lines.push(`- **Ошибки прогона:** консоль — \`${results.errors.console}\`, исключения страницы — \`${results.errors.page}\`, упавшие сетевые запросы — \`${results.errors.failed}\``);
  lines.push('');

  lines.push('## 1. Проверка норматива `059-В8` (`10 Мбит/с`, `RTT 40 мс`)');
  lines.push('');
  lines.push(`Итоговый статус: **${normStatus}**.`);
  lines.push('');
  lines.push('| Показатель | Норматив `059-В8` | Факт (`10 Мбит/с`, холодный Дом `#/home`) | Факт (`10 Мбит/с`, первый вход Заставка `#/`) | Статус |');
  lines.push('| --- | ---: | ---: | ---: | :---: |');
  lines.push(`| Время до готовности | ≤ 5,00 с | **${fmtMs(p10.coldHome.wallMs)}** | ${fmtMs(p10.coldSplash.wallMs)} | ${timeOk ? 'ОК' : 'ПРЕВЫШЕНИЕ'} |`);
  lines.push(`| Объём по сети (gzip) | ≤ 1,50 МБ | **${fmtBytes(p10.coldHome.transferBytes)}** | ${fmtBytes(p10.coldSplash.transferBytes)} | ${bytesOk ? 'ОК' : 'ПРЕВЫШЕНИЕ'} |`);
  lines.push(`| Число сетевых запросов | — | ${p10.coldHome.networkRequests} | ${p10.coldSplash.networkRequests} | — |`);
  lines.push('');

  lines.push('## 2. Сводная таблица по 3 профилям сети × 3 сценариям');
  lines.push('');
  lines.push('| Сценарий | `10 Мбит/с` (время / сеть) | `20 Мбит/с` (время / сеть) | `∞` без лимита (время / сеть) |');
  lines.push('| --- | ---: | ---: | ---: |');

  const addSummaryRow = (title, pick) => {
    const a = pick(p10);
    const b = pick(p20);
    const c = pick(pInf);
    lines.push(
      `| ${title} | ${fmtMs(a.wallMs)} / ${fmtBytes(a.transferBytes)} | ${fmtMs(b.wallMs)} / ${fmtBytes(b.transferBytes)} | ${fmtMs(c.wallMs)} / ${fmtBytes(c.transferBytes)} |`,
    );
  };

  addSummaryRow('1а. Холодный первый вход (`/keykick/` → Заставка `#/`)', (p) => p.coldSplash);
  addSummaryRow('1б. Холодный старт → Дом (`#/home`, пустой кэш + IDB)', (p) => p.coldHome);
  addSummaryRow('2. Тёплый старт `F5` (`#/home`, тёплый кэш + IDB)', (p) => p.warmF5);
  for (let i = 0; i < p10.spa.length; i++) {
    const label = `3.${i + 1}. SPA: ${p10.spa[i].label}`;
    addSummaryRow(label, (p) => p.spa[i].sample);
  }
  lines.push('');

  lines.push('## 3. Трёхкомпонентная декомпозиция (`Сеть + IndexedDB + CPU / Long Tasks`)');
  lines.push('');
  lines.push('Методика разложения: `Сеть` — объединённая длительность активных сетевых интервалов CDP (без двойного счёта параллельных загрузок); `IndexedDB` — время открытия баз и операций `IDBObjectStore` внутри окна замера; `CPU / Canvas / WebP` — остаток времени до визуальной готовности экрана (`Итого − Сеть − IDB`); отдельно приведены `TBT` (Total Blocking Time) и пик `Long Task > 50 мс`.');
  lines.push('');

  for (const prof of results.profiles) {
    lines.push(`### Профиль: ${prof.title}`);
    lines.push('');
    lines.push('| Сценарий / шаг | Итого | Сеть (мс / байты / запр.) | IndexedDB (мс / вызовы) | CPU + Canvas + WebP | TBT / пик LT (>50 мс) |');
    lines.push('| --- | ---: | ---: | ---: | ---: | ---: |');

    const rows = [
      ['1а. Холодный вход → Заставка `#/`', prof.coldSplash],
      ['1б. Холодный старт → Дом `#/home`', prof.coldHome],
      ['2. Тёплый старт `F5` (`#/home`)', prof.warmF5],
      ...prof.spa.map((s, idx) => [`3.${idx + 1}. ${s.label}`, s.sample]),
    ];

    for (const [name, s] of rows) {
      const netCol = `${fmtMs(s.netMs)} / ${fmtBytes(s.transferBytes)} / ${s.networkRequests} (${s.cachedRequests} кэш)`;
      const idbCol = `${fmtMs(s.idbMs)} / ${s.idbCalls} (откр.: ${s.idbOpens})`;
      const ltCol = `${fmtMs(s.tbtMs)} / ${fmtMs(s.maxLongTaskMs)} (${s.longTaskCount} шт.)`;
      lines.push(`| ${name} | **${fmtMs(s.wallMs)}** | ${netCol} | ${idbCol} | ${fmtMs(s.cpuMs)} | ${ltCol} |`);
    }
    lines.push('');
  }

  const topCold = topResources(p10.coldHome.resources, 10);
  const allResources10 = [
    ...p10.coldHome.resources,
    ...p10.spa.flatMap((s) => s.sample.resources),
  ];
  const topAll = topResources(allResources10, 10);

  lines.push('## 4. Топ-10 самых тяжёлых ресурсов');
  lines.push('');
  lines.push('### 4.1. Холодный старт Дома (`#/home`, `10 Мбит/с`)');
  lines.push('');
  lines.push('| # | Ресурс | Тип | Передано (gzip) | Время загрузки |');
  lines.push('| ---: | --- | --- | ---: | ---: |');
  topCold.forEach((r, idx) => {
    lines.push(`| ${idx + 1} | \`${r.path}\` | ${r.mime || '—'} | **${fmtBytes(r.transferBytes)}** | ${fmtMs(r.durationMs)} |`);
  });
  lines.push('');

  lines.push('### 4.2. Вся цепочка прогона (`Холодный Дом + переходы SPA`, `10 Мбит/с`)');
  lines.push('');
  lines.push('| # | Ресурс | Тип | Передано (gzip) | Время загрузки |');
  lines.push('| ---: | --- | --- | ---: | ---: |');
  topAll.forEach((r, idx) => {
    lines.push(`| ${idx + 1} | \`${r.path}\` | ${r.mime || '—'} | **${fmtBytes(r.transferBytes)}** | ${fmtMs(r.durationMs)} |`);
  });
  lines.push('');

  lines.push('## 5. Предметные рекомендации по оптимизации');
  lines.push('');
  lines.push(buildRecommendations(results, p10.coldHome, topCold, topAll));
  lines.push('');

  return lines.join('\n');
}
