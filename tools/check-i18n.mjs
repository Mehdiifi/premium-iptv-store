import puppeteer from 'puppeteer-core';
const BASE = 'http://localhost:3000';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
const KEY = /\b(common|nav|hero|home|plan|checkout|confirmation|auth|account|status|payment|admin|footer|faq)\.[a-zA-Z0-9.]+\b/g;
const bad = new Set();
async function scan(url) {
  await page.goto(BASE + url, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 500));
  const text = await page.evaluate(() => document.body.innerText);
  for (const m of text.match(KEY) || []) bad.add(`${url}: ${m}`);
}
for (const lang of ['fr', 'ar', 'en']) {
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.evaluate((l) => localStorage.setItem('lang', l), lang);
  for (const u of ['/', '/abonnements', '/commander/6-mois', '/connexion', '/inscription']) await scan(u);
}
console.log(bad.size ? [...bad].join('\n') : 'no missing keys');
await browser.close();
