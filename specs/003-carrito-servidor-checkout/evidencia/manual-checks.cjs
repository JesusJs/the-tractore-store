// Ejecutar (backend en :5271 y shell + remotes sirviendo, ver quickstart): `mkdir -p /tmp/shots && OUT_DIR=/tmp/shots NODE_PATH=$PWD/node_modules node specs/003-carrito-servidor-checkout/evidencia/manual-checks.cjs` (ONLY=Q1,Q5 filtra casos).
// Manual checks T035 + T050 (Q1..Q8) against the REAL backend (http://localhost:5271), real Chrome via Playwright.
// Backend is never stopped: "server down" = requests blocked in the browser (route.abort).
const { chromium } = require('@playwright/test');
const fs = require('fs');

const SHELL = 'http://localhost:4200';
const STANDALONE = 'http://localhost:4203';
const API = 'http://localhost:5271/api/v1';
const OUT = process.env.OUT_DIR;
const results = [];
const money = (s) => (s.match(/\$[\d,]+\.\d{2}/g) || []);

async function check(id, title, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(id)) return;
  const t0 = Date.now();
  const ev = [];
  try {
    const verdict = await fn(ev);
    results.push({ id, title, verdict: verdict === false ? 'FAIL' : verdict === 'BLOCKED' ? 'LIMITACIÓN' : 'PASS', ev, ms: Date.now() - t0 });
  } catch (e) {
    results.push({ id, title, verdict: 'FAIL', ev: [...ev, 'EXCEPTION: ' + String(e.message).split('\n')[0]], ms: Date.now() - t0 });
  }
  const r = results[results.length - 1];
  console.log(`[${r.verdict}] ${id} ${title}`);
  r.ev.forEach((x) => console.log('      - ' + x));
}

function track(page) {
  const log = { cartGets: 0, backend: [], consoleErrors: [] };
  page.on('request', (r) => {
    if (r.url().startsWith(API)) {
      log.backend.push(`${r.method()} ${r.url().replace(API, '')}`);
      if (r.method() === 'GET' && /\/cart$/.test(r.url())) log.cartGets++;
    }
  });
  page.on('console', (m) => { if (m.type() === 'error') log.consoleErrors.push(m.text().slice(0, 160)); });
  return log;
}

async function badge(page) {
  const l = page.locator('.ts-header__cart-badge');
  return (await l.count()) ? (await l.first().innerText()).trim() : '0(no badge)';
}

async function addViaUi(page, sku) {
  const product = sku.split('-').slice(0, 2).join('-');
  await page.goto(`${SHELL}/mfe_decide?id=${product}`, { waitUntil: 'networkidle' });
  await page.locator('.ds-variant-btn', { hasText: sku }).click();
  await page.locator('ds-button button', { hasText: /add to basket/i }).waitFor();
  const post = page.waitForResponse((r) => r.url().endsWith('/cart/items') && r.request().method() === 'POST');
  await page.locator('ds-button button', { hasText: /add to basket/i }).click();
  return (await post).status();
}

async function fillCheckout(page) {
  await page.locator('#checkout-first-name').fill('Test');
  await page.locator('#checkout-last-name').fill('Playwright');
  await page.locator('ds-button button', { hasText: /choose a store/i }).click();
  await page.locator('.ts-modal__item').first().click();
  await page.waitForFunction(() => document.querySelector('form')?.className.includes('ng-valid'), null, { timeout: 5000 });
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const newCtx = async () => browser.newContext({ viewport: { width: 1280, height: 900 } });
  const cookieHeader = async (ctx) => (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
  const apiAdd = async (ctx, sku, times = 1) => {
    let last;
    for (let i = 0; i < times; i++) last = await ctx.request.post(`${API}/cart/items`, { data: { sku } });
    return last;
  };
  const apiCart = async (ctx) => (await ctx.request.get(`${API}/cart`)).json();

  // shared state between Q1 and Q5
  let ctxA, pageA, logA, q1Total;

  await check('Q1', 'Precio real (AU-07-YE = 5000, no 4000)', async (ev) => {
    ctxA = await newCtx(); pageA = await ctxA.newPage(); logA = track(pageA);
    const st = await addViaUi(pageA, 'AU-07-YE');
    ev.push(`POST /cart/items => ${st}`);
    await pageA.goto(`${SHELL}/mfe_checkout`, { waitUntil: 'networkidle' });
    await pageA.locator('.e_Cart__item').first().waitFor();
    const line = await pageA.locator('.e_Cart__item').first().innerText();
    const summary = await pageA.locator('.e_Cart__summary').innerText();
    q1Total = money(summary).pop();
    ev.push('línea: ' + line.replace(/\s+/g, ' '));
    ev.push('resumen: ' + summary.replace(/\s+/g, ' ').slice(0, 90));
    const server = await apiCart(ctxA);
    ev.push(`servidor: price=${server.items[0].price} total=${server.total}`);
    await pageA.screenshot({ path: `${OUT}/q1-cart.png` });
    return line.includes('$5,000.00') && !line.includes('$4,000.00') && server.items[0].price === 5000;
  });

  await check('Q2', 'Persistencia (recarga + otra pestaña, sin tractor_cart)', async (ev) => {
    await pageA.reload({ waitUntil: 'networkidle' });
    await pageA.locator('.e_Cart__item').first().waitFor();
    const afterReload = (await pageA.locator('.e_Cart__item').first().innerText()).replace(/\s+/g, ' ');
    const b1 = await badge(pageA);
    const tab2 = await ctxA.newPage();
    await tab2.goto(`${SHELL}/mfe_explore/machines`, { waitUntil: 'networkidle' });
    const b2 = await badge(tab2);
    const keys = await tab2.evaluate(() => Object.keys(localStorage));
    ev.push(`tras recargar: ${afterReload.slice(0, 60)}; contador=${b1}`);
    ev.push(`otra pestaña (explore): contador=${b2}; localStorage=${JSON.stringify(keys)}`);
    // legacy key is removed, not read
    const ctxB = await newCtx();
    await ctxB.addInitScript(() => localStorage.setItem('tractor_cart', JSON.stringify({ items: [{ variantId: 'LEGACY', quantity: 9 }] })));
    const pB = await ctxB.newPage();
    await pB.goto(`${SHELL}/mfe_checkout`, { waitUntil: 'networkidle' });
    const legacy = await pB.evaluate(() => localStorage.getItem('tractor_cart'));
    const txt = await pB.locator('.e_Cart__empty, .e_Cart__layout').first().innerText();
    ev.push(`clave antigua sembrada: tras cargar => ${legacy === null ? 'borrada' : 'PRESENTE'}; carrito mostrado: ${txt.replace(/\s+/g, ' ').slice(0, 30)}`);
    await ctxB.close(); await tab2.close();
    return afterReload.includes('$5,000.00') && b1 === '1' && b2 === '1' && !keys.includes('tractor_cart') && legacy === null && /empty/i.test(txt);
  });

  await check('Q3', 'Quitar una de varias líneas', async (ev) => {
    const ctx = await newCtx(); const page = await ctx.newPage();
    await page.goto(`${SHELL}/mfe_checkout`, { waitUntil: 'networkidle' }); // creates the session
    for (const sku of ['CL-01-GR', 'AU-02-OG', 'AU-07-YE']) await apiAdd(ctx, sku);
    await page.reload({ waitUntil: 'networkidle' });
    const before = await page.locator('.e_Cart__item').count();
    const del = page.waitForResponse((r) => r.request().method() === 'DELETE');
    await page.locator('.e_Cart__item').nth(1).locator('ds-button button').click();
    const st = (await del).status();
    await page.waitForFunction((n) => document.querySelectorAll('.e_Cart__item').length === n - 1, before);
    const names = await page.locator('.e_Cart__itemName').allInnerTexts();
    const shownTotal = money(await page.locator('.e_Cart__summary').innerText()).pop();
    const server = await apiCart(ctx);
    ev.push(`líneas ${before} -> ${names.length} (DELETE => ${st}); quedan: ${names.join(', ')}`);
    ev.push(`total mostrado ${shownTotal} vs servidor ${server.total}; servidor ${server.items.map((i) => i.variantId).join(',')}`);
    await ctx.close();
    return before === 3 && names.length === 2 && server.items.length === 2 && shownTotal === '$' + Number(server.total).toLocaleString('en-US', { minimumFractionDigits: 2 });
  });

  await check('Q4', 'Sesión nueva: vacío sin error y una sola sesión (un Set-Cookie)', async (ev) => {
    const ctx = await newCtx(); const page = await ctx.newPage(); const log = track(page);
    const setCookies = [];
    page.on('response', async (r) => { if (!r.url().startsWith(API)) return; const hs = await r.headersArray(); hs.filter((h) => h.name.toLowerCase() === 'set-cookie').forEach(() => setCookies.push(r.request().method() + ' ' + r.url().replace(API, ''))); });
    await ctx.clearCookies();
    await page.goto(`${SHELL}/mfe_checkout`, { waitUntil: 'networkidle' });
    const cookies = (await ctx.cookies()).filter((c) => c.name === 'ts_session');
    const alerts = await page.locator('ds-alert').count();
    const emptyTxt = await page.locator('.e_Cart__empty').innerText().catch(() => '(sin estado vacío)');
    ev.push(`GET /cart al arrancar: ${log.cartGets}; Set-Cookie en: ${JSON.stringify(setCookies)}; cookies ts_session: ${cookies.length}`);
    ev.push(`alertas: ${alerts}; vacío: ${emptyTxt.replace(/\s+/g, ' ').slice(0, 30)}; contador: ${await badge(page)}`);
    // also reload with the cookie already there: still one GET
    log.cartGets = 0;
    await page.reload({ waitUntil: 'networkidle' });
    ev.push(`tras recargar con cookie: GET /cart = ${log.cartGets}`);
    await ctx.close();
    // Criterio (decidido 2026-12-20): una sola sesión (un Set-Cookie); los GET /cart que coinciden en vuelo se comparten;
    // la página de carrito refresca al entrar a propósito (por eso en /mfe_checkout puede haber 2 GET: encabezado + página).
    return setCookies.length === 1 && cookies.length === 1 && alerts === 0 && /empty/i.test(emptyTxt);
  });

  await check('Q5', 'Pedido completo: recibo = total visto; carrito a 0', async (ev) => {
    const preTotal = q1Total;
    await pageA.goto(`${SHELL}/mfe_checkout/checkout`, { waitUntil: 'networkidle' });
    logA.backend.length = 0;
    await fillCheckout(pageA);
    await pageA.locator('ds-button[type=submit] button, button[type=submit]').first().click();
    await pageA.waitForURL(/\/mfe_checkout\/thanks\?orderId=/, { timeout: 15000 });
    await pageA.locator('.e_Thanks__card').waitFor();
    const thanks = await pageA.locator('.e_Thanks__totals').innerText();
    const receiptTotal = money(thanks).pop();
    const orderId = new URL(pageA.url()).searchParams.get('orderId');
    await pageA.waitForTimeout(500);
    const server = await apiCart(ctxA);
    const warning = await pageA.getByText('some items are still in your basket').count();
    ev.push(`total visto en el carrito: ${preTotal}; total del recibo: ${receiptTotal}; pedido ${orderId}`);
    ev.push(`peticiones: ${logA.backend.filter((x) => !x.startsWith('GET /catalog')).join(' | ')}`);
    ev.push(`servidor tras el pedido: items=${server.items.length} totalItems=${server.totalItems}; contador=${await badge(pageA)}; aviso de vaciado incompleto=${warning}`);
    await pageA.screenshot({ path: `${OUT}/q5-thanks.png` });
    return receiptTotal === preTotal && server.items.length === 0 && warning === 0 && (await badge(pageA)).startsWith('0');
  });

  await check('Q6', 'Errores 404/409 al añadir en decide (ds-alert + traceId, contador intacto, ✕, éxito limpia)', async (ev) => {
    const ctx = await newCtx(); const page = await ctx.newPage();
    await page.goto(`${SHELL}/mfe_decide?id=CL-01`, { waitUntil: 'networkidle' });
    let rewrite = null;
    await page.route(`${API}/cart/items`, (route) => {
      if (route.request().method() !== 'POST' || !rewrite) return route.continue();
      return route.continue({ postData: JSON.stringify({ sku: rewrite }) });
    });
    const add = async (variantBtn) => {
      await page.locator('.ds-variant-btn', { hasText: variantBtn }).click();
      const resp = page.waitForResponse((r) => r.url().endsWith('/cart/items') && r.request().method() === 'POST');
      await page.locator('ds-button button', { hasText: /add to basket/i }).click();
      return (await resp).status();
    };
    const alertText = async () => (await page.locator('ds-alert').first().innerText()).replace(/\s+/g, ' ');
    const before = await badge(page);
    rewrite = 'CL-01-GY'; // real variant with stock 0 => real 409
    const s409 = await add('CL-01-GR');
    const t409 = await alertText();
    ev.push(`409 real (sku CL-01-GY, stock 0): HTTP ${s409}; alerta: ${t409.slice(0, 110)}`);
    await page.screenshot({ path: `${OUT}/q6-409.png` });
    const ok409 = s409 === 409 && /Warning/.test(t409) && !/Error/.test(t409) && /Added 0 of 1 unit\. 1 could not be added because there is not enough stock/.test(t409) && /Reference: [0-9a-f]{8,}/.test(t409);
    const after409 = await badge(page);
    await page.locator('ds-alert button[aria-label="Dismiss"]').click();
    const closed = await page.locator('ds-alert').waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false);
    rewrite = 'NOPE-00-XX'; // inexistent variant => real 404
    const s404 = await add('CL-01-GR');
    const t404 = await alertText();
    ev.push(`404 real (sku NOPE-00-XX): HTTP ${s404}; alerta: ${t404.slice(0, 110)}`);
    const ok404 = s404 === 404 && /no longer exists/.test(t404) && /Reference: [0-9a-f]{8,}/.test(t404);
    rewrite = null;
    const sOk = await add('CL-01-GR');
    await page.waitForTimeout(300);
    const cleared = (await page.locator('ds-alert').count()) === 0;
    const after = await badge(page);
    ev.push(`contador antes=${before}, tras 409=${after409}, tras éxito=${after}; ✕ cierra=${closed}; un añadido correcto (HTTP ${sOk}) quita el aviso=${cleared}`);
    // finding: explore card
    const ex = await ctx.newPage();
    await ex.goto(`${SHELL}/mfe_explore/machines`, { waitUntil: 'networkidle' });
    const cardButtons = await ex.locator('ds-product-card button').count();
    ev.push(`explore (listado): tarjetas=${await ex.locator('ds-product-card').count()}, botones de añadir=${cardButtons} (esperado 0: añadir al carrito vive en decide, según la guía)`);
    await ctx.close();
    return ok409 && ok404 && after409 === before && closed && cleared && sOk === 200 && cardButtons === 0;
  });

  await check('Q7', 'Límite real (99 unidades o 50 líneas) con el backend dev', async (ev) => {
    const ctx = await newCtx(); const page = await ctx.newPage();
    await page.goto(`${SHELL}/mfe_checkout`, { waitUntil: 'networkidle' });
    const cookie = await cookieHeader(ctx);
    const codes = [];
    for (let i = 0; i < 12; i++) {
      const r = await fetch(`${API}/cart/items`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ sku: 'AU-02-OG' }) });
      codes.push(r.status);
    }
    const cart = await apiCart(ctx);
    ev.push(`mismo cookie, AU-02-OG x12 por HTTP: ${codes.join(' ')} (servidor: x${cart.items[0].quantity}); stock máximo del dev = 10 y es acumulado`);
    ev.push('50 líneas: el catálogo dev solo tiene 47 variantes => inalcanzable. 99 unidades: inalcanzable (stock 10).');
    await ctx.close();
    ev.push('RESULTADO: LIMITACIÓN DE LOS DATOS DEV (stock máx. 10); el límite se verifica con test unitario y con Q7b (400 simulado)');
    return 'BLOCKED';
  });

  await check('Q7b', 'UI ante un 400 VALIDATION_ERROR sin details (respuesta SIMULADA en el navegador, no backend real)', async (ev) => {
    const ctx = await newCtx(); const page = await ctx.newPage();
    await page.route(`${API}/cart/items`, (route) => route.request().method() === 'POST'
      ? route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'VALIDATION_ERROR', message: 'Cart limit exceeded: technical text', traceId: 'sim-trace-7' }) })
      : route.continue());
    await page.goto(`${SHELL}/mfe_decide?id=AU-02`, { waitUntil: 'networkidle' });
    await page.locator('.ds-variant-btn', { hasText: 'AU-02-OG' }).click();
    await page.locator('ds-button button', { hasText: /add to basket/i }).click();
    await page.locator('ds-alert').first().waitFor();
    const t = (await page.locator('ds-alert').first().innerText()).replace(/\s+/g, ' ');
    ev.push(`alerta: ${t}`);
    await page.screenshot({ path: `${OUT}/q7b-limit-simulated.png` });
    await ctx.close();
    return t.includes('Your basket has reached its limit (50 different items, 99 units each).') && !t.includes('technical text') && !/VALIDATION_ERROR/.test(t);
  });

  await check('Q8', 'Servidor caído (peticiones al backend bloqueadas): vacío + aviso no bloqueante', async (ev) => {
    const ctx = await newCtx(); const page = await ctx.newPage();
    await page.route(`${API}/**`, (route) => route.abort('connectionrefused'));
    await page.goto(`${SHELL}/mfe_checkout`, { waitUntil: 'networkidle' });
    await page.locator('.e_Cart__empty').waitFor({ timeout: 5000 });
    const alerts = await page.locator('ds-alert').count();
    const alertTxt = alerts ? (await page.locator('ds-alert').first().innerText()).replace(/\s+/g, ' ') : '';
    const headerAlerts = await page.locator('header ds-alert, app-header ds-alert').count();
    const bodyTxt = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    ev.push(`estado vacío visible; alertas=${alerts} (en el encabezado=${headerAlerts}); texto: ${alertTxt.slice(0, 80)}; contador=${await badge(page)}; página en blanco=${bodyTxt.length < 20}`);
    await page.screenshot({ path: `${OUT}/q8-down.png` });
    const b8 = await badge(page);
    await ctx.close();
    return alerts === 1 && /Cannot reach the server/.test(alertTxt) && headerAlerts === 0 && b8.startsWith('0');
  });

  // ---------------- T035: standalone mfe_checkout on :4203 ----------------
  const sctx = await newCtx(); const sp = await sctx.newPage(); const slog = track(sp);
  await check('T035-1', 'Raíz suelta redirige a /mfe_checkout y muestra el carrito', async (ev) => {
    await sp.goto(`${STANDALONE}/`, { waitUntil: 'networkidle' });
    await sp.locator('app-cart, .e_Cart__empty, .e_Cart__layout, .e_Cart__title').first().waitFor();
    ev.push(`URL final: ${sp.url()}; título: ${await sp.locator('.e_Cart__title').innerText()}`);
    return sp.url() === `${STANDALONE}/mfe_checkout`;
  });
  await check('T035-2', 'Pedido desde el arranque suelto llega al backend (GET /orders/{id})', async (ev) => {
    await apiAdd(sctx, 'AU-07-YE');
    await sp.goto(`${STANDALONE}/mfe_checkout/checkout`, { waitUntil: 'networkidle' });
    await fillCheckout(sp);
    slog.backend.length = 0;
    await sp.locator('ds-button[type=submit] button, button[type=submit]').first().click();
    await sp.waitForURL(/\/mfe_checkout\/thanks\?orderId=/, { timeout: 15000 });
    await sp.locator('.e_Thanks__card').waitFor();
    const orderId = new URL(sp.url()).searchParams.get('orderId');
    const order = await (await sctx.request.get(`${API}/orders/${orderId}`)).json();
    const shown = money(await sp.locator('.e_Thanks__totals').innerText()).pop();
    ev.push(`URL ${sp.url().replace(STANDALONE, '')}; peticiones: ${slog.backend.filter((x) => /orders|DELETE/.test(x)).join(' | ')}`);
    ev.push(`backend: pedido ${order.id} total=${order.total} storeId=${order.storeId}; recibo mostrado ${shown}`);
    return !!order.id && order.id === orderId && shown === '$' + Number(order.total).toLocaleString('en-US', { minimumFractionDigits: 2 });
  });
  await check('T035-3', 'Backend inaccesible: mismo ds-alert y carrito intacto', async (ev) => {
    await apiAdd(sctx, 'AU-07-YE');
    await sp.goto(`${STANDALONE}/mfe_checkout/checkout`, { waitUntil: 'networkidle' });
    await fillCheckout(sp);
    await sp.route(`${API}/orders`, (route) => route.abort('connectionrefused'));
    await sp.locator('ds-button[type=submit] button, button[type=submit]').first().click();
    await sp.locator('ds-alert').first().waitFor();
    const t = (await sp.locator('ds-alert').first().innerText()).replace(/\s+/g, ' ');
    await sp.unroute(`${API}/orders`);
    const server = await apiCart(sctx);
    ev.push(`URL ${sp.url().replace(STANDALONE, '')}; alerta: ${t}; carrito en servidor: ${server.items.length} línea(s)`);
    await sp.screenshot({ path: `${OUT}/t035-down.png` });
    return /Cannot reach the server/.test(t) && server.items.length === 1 && /\/mfe_checkout\/checkout$/.test(sp.url());
  });
  await check('T035-4', 'Modal con teclado: Escape cierra y el foco vuelve a «CHOOSE A STORE»', async (ev) => {
    await sp.goto(`${STANDALONE}/mfe_checkout/checkout`, { waitUntil: 'networkidle' });
    const trigger = sp.locator('ds-button button', { hasText: /choose a store/i });
    let guard = 0;
    while (guard++ < 40 && !(await trigger.evaluate((el) => el === document.activeElement))) await sp.keyboard.press('Tab');
    await sp.keyboard.press('Enter');
    await sp.locator('[role="dialog"]').waitFor();
    const inDialog = await sp.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
    const attrs = await sp.locator('[role="dialog"]').getAttribute('aria-modal');
    await sp.keyboard.press('Escape');
    await sp.waitForTimeout(200);
    const closed = (await sp.locator('[role="dialog"]').count()) === 0;
    const back = await trigger.evaluate((el) => el === document.activeElement);
    ev.push(`Tab x${guard} hasta el botón; foco dentro del diálogo=${inDialog}; aria-modal=${attrs}; Escape cierra=${closed}; foco vuelve al botón=${back}`);
    return inDialog && attrs === 'true' && closed && back;
  });
  await check('T035-5', 'Enlace a /mfe_explore… vuelve al carrito (limitación aceptada)', async (ev) => {
    await sp.goto(`${STANDALONE}/mfe_explore/machines`, { waitUntil: 'networkidle' });
    await sp.locator('.e_Cart__title').waitFor();
    ev.push(`URL final: ${sp.url().replace(STANDALONE, '')}`);
    return sp.url() === `${STANDALONE}/mfe_checkout`;
  });
  await sctx.close(); if (ctxA) await ctxA.close(); await browser.close();

  fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => r.verdict !== 'PASS').length;
  console.log(`\nRESUMEN: ${results.length - failed}/${results.length} PASS`);
})();
