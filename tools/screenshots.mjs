import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:3000';
const OUT = process.env.OUT || '/downloads/iptv-store';
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1', '--lang=fr-FR'],
});

async function newPage(ctx, viewport = { width: 1440, height: 900 }) {
  const page = await ctx.newPage();
  await page.setViewport({ ...viewport, deviceScaleFactor: 1 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  return page;
}

async function shot(page, name, opts = {}) {
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 450));
  await page.screenshot({ path: `${OUT}/${name}.png`, ...opts });
  console.log('shot', name);
}

async function login(page, email, password, redirect = '/compte') {
  await page.goto(`${BASE}/connexion`, { waitUntil: 'networkidle0' });
  await page.type('#email', email);
  await page.type('#password', password);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle0' }),
    page.click('button[type="submit"]'),
  ]);
  if (!page.url().includes(redirect)) await page.goto(`${BASE}${redirect}`, { waitUntil: 'networkidle0' });
}

// 1-2. Homepage (desktop)
{
  const ctx = await browser.createBrowserContext();
  const page = await newPage(ctx);
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('h1');
  await shot(page, '01-home-desktop');
  await shot(page, '02-home-full', { fullPage: true });

  // 3. Plans page
  await page.goto(`${BASE}/abonnements`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('table.data');
  await shot(page, '03-plans');

  // 4-5. Order flow: fill the checkout form and place a real order
  await page.goto(`${BASE}/commander/6-mois`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#name');
  await page.type('#name', 'Mehdi Tahiri');
  await page.type('#email', 'mehdi.demo@example.ma');
  await page.type('#whatsapp', '+212690070074');
  await page.type('input[placeholder]', ''); // no-op to keep focus
  await page.click('input[placeholder="Entrez votre code"]');
  await page.type('input[placeholder="Entrez votre code"]', 'BIENVENUE10');
  await page.click('button[type="button"]');
  await new Promise((r) => setTimeout(r, 700));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, '04-checkout');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle0' }),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForSelector('text/Facture', { timeout: 8000 }).catch(() => {});
  await shot(page, '05-confirmation');
  await ctx.close();
}

// 6. Customer dashboard
{
  const ctx = await browser.createBrowserContext();
  const page = await newPage(ctx);
  await login(page, 'client@demo.ma', 'Client1234!', '/compte');
  await page.waitForSelector('table.data, .glass');
  await shot(page, '06-account');
  await ctx.close();
}

// 7-8. Admin
{
  const ctx = await browser.createBrowserContext();
  const page = await newPage(ctx);
  await login(page, 'rajawifoor@gmail.com', 'Admin1234!', '/admin');
  await page.waitForSelector('text/Clients', { timeout: 8000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 600));
  await shot(page, '07-admin-overview');
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('aside button')].find((b) => b.textContent.includes('Commandes'));
    if (btn) btn.click();
  });
  await new Promise((r) => setTimeout(r, 900));
  await shot(page, '08-admin-orders');
  await ctx.close();
}

// 9. Mobile home
{
  const ctx = await browser.createBrowserContext();
  const page = await newPage(ctx, { width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
  await shot(page, '09-mobile-home');
  await page.goto(`${BASE}/commander/12-mois`, { waitUntil: 'networkidle0' });
  await shot(page, '10-mobile-checkout');
  await ctx.close();
}

// 11. Arabic (RTL) home
{
  const ctx = await browser.createBrowserContext();
  const page = await newPage(ctx);
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.setItem('lang', 'ar'));
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
  await shot(page, '11-arabic-home');
  await ctx.close();
}

await browser.close();
console.log('done');
