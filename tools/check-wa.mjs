import puppeteer from 'puppeteer-core';
const BASE = 'http://localhost:3000';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const ctx = await browser.createBrowserContext();
const page = await ctx.newPage();
await page.setViewport({ width: 1440, height: 900 });

async function links(url) {
  await page.goto(BASE + url, { waitUntil: 'networkidle0' });
  const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href*="wa.me"]')].map((a) => a.href));
  console.log(`\n${url} -> ${hrefs.length} wa.me link(s)`);
  for (const h of new Set(hrefs)) console.log('  ', h.slice(0, 130));
  return hrefs;
}
const bad = [];
for (const u of ['/', '/abonnements', '/commander/6-mois', '/connexion']) {
  for (const h of await links(u)) {
    const m = h.match(/wa\.me\/(\d+)/);
    if (!m || m[1] !== '212640300009') bad.push(`${u}: ${h}`);
    if (/\s/.test(h)) bad.push(`space in ${u}`);
  }
}
// order flow -> confirmation page link
await page.goto(BASE + '/commander/1-mois', { waitUntil: 'networkidle0' });
await page.type('#name', 'Verif Numero');
await page.type('#email', 'verif.num@example.ma');
await page.type('#whatsapp', '+212661000222');
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('button[type="submit"]')]);
const confHrefs = await links(page.url().replace(BASE, ''));
for (const h of confHrefs) {
  const m = h.match(/wa\.me\/(\d+)/);
  if (!m || m[1] !== '212640300009') bad.push(`confirmation: ${h}`);
}
// logged-in account support link
await page.goto(BASE + '/connexion', { waitUntil: 'networkidle0' });
await page.type('#email', 'client@demo.ma');
await page.type('#password', 'Client1234!');
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('button[type="submit"]')]);
await page.goto(BASE + '/compte', { waitUntil: 'networkidle0' });
const tab = await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Support/.test(b.textContent))?.click());
await new Promise((r) => setTimeout(r, 400));
const supHrefs = await links('/compte');
for (const h of supHrefs) {
  const m = h.match(/wa\.me\/(\d+)/);
  if (!m || m[1] !== '212640300009') bad.push(`account: ${h}`);
}
console.log(bad.length ? '\nPROBLEMS:\n' + bad.join('\n') : '\nall wa.me links use 212640300009, no spaces');
await browser.close();
