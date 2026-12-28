const crypto = require('crypto');
const { all, get, run, getSetting, setSetting } = require('./db');
const { hashPassword, verifyPassword } = require('./auth');
const { addMonths } = require('./lib');

function daysAgo(n) { return new Date(Date.now() - n * 86400000); }

const SETTINGS = {
  site_name: 'Premium IPTV',
  tagline: 'Le meilleur de la télévision, partout, sur tous vos écrans.',
  whatsapp_number: '+212640300009',
  support_email: 'Rajawifoor@gmail.com',
  support_hours: 'Tous les jours de 9h à 23h',
  currency: 'MAD',
  legal_notice: 'Boutique de démonstration. Ne vendez que des abonnements pour des contenus dont vous détenez les droits de diffusion.',
  hero: {
    fr: { title: 'Découvrez une nouvelle expérience TV', subtitle: 'Plus de 15 000 chaînes, films et séries en 4K, sur tous vos appareils. Activation en moins de 10 minutes.' },
    ar: { title: 'اكتشف تجربة تلفزيونية جديدة', subtitle: 'أكثر من 15000 قناة وأفلام ومسلسلات بجودة 4K على جميع أجهزتك. التفعيل في أقل من 10 دقائق.' },
    en: { title: 'Discover a new TV experience', subtitle: 'Over 15,000 channels, movies and series in 4K, on every device. Activated in under 10 minutes.' },
  },
  features: [
    { icon: 'quality', fr: 'Qualité 4K & FHD', ar: 'جودة 4K و FHD', en: '4K & FHD quality',
      desc: { fr: 'Image nette et stable, même aux heures de forte audience.', ar: 'صورة واضحة ومستقرة حتى في أوقات الذروة.', en: 'Sharp, stable picture even at peak hours.' } },
    { icon: 'channels', fr: '15 000+ chaînes', ar: 'أكثر من 15000 قناة', en: '15,000+ channels',
      desc: { fr: 'Sport, cinéma, jeunesse, chaînes arabes et internationales.', ar: 'رياضة، سينما، أطفال، قنوات عربية وعالمية.', en: 'Sport, movies, kids, Arabic and international channels.' } },
    { icon: 'vod', fr: 'Films et séries à la demande', ar: 'أفلام ومسلسلات عند الطلب', en: 'Movies & series on demand',
      desc: { fr: 'Des milliers de titres, catalogue mis à jour chaque semaine.', ar: 'آلاف العناوين، تُحدَّث كل أسبوع.', en: 'Thousands of titles, updated every week.' } },
    { icon: 'devices', fr: 'Multi-écrans simultanés', ar: 'عدة شاشات في نفس الوقت', en: 'Multiple screens at once',
      desc: { fr: 'Smart TV, téléphone et tablette en même temps, sans coupure.', ar: 'تلفاز وهاتف وجهاز لوحي في نفس الوقت بلا انقطاع.', en: 'Smart TV, phone and tablet at once, no interruptions.' } },
    { icon: 'support', fr: 'Support WhatsApp 7j/7', ar: 'دعم واتساب 7 أيام في الأسبوع', en: 'WhatsApp support 7/7',
      desc: { fr: 'Une question ? Réponse en quelques minutes, tous les jours.', ar: 'سؤال؟ جواب في دقائق، كل يوم.', en: 'A question? An answer in minutes, every day.' } },
    { icon: 'uptime', fr: 'Serveurs stables 99,9 %', ar: 'خوادم مستقرة 99.9٪', en: '99.9% stable servers',
      desc: { fr: 'Infrastructure surveillée 24h/24, très peu d’interruptions.', ar: 'بنية تحتية مراقبة 24/24، انقطاعات نادرة.', en: 'Monitored 24/7 infrastructure, very few interruptions.' } },
  ],
  devices: [
    { icon: 'tv', fr: 'Smart TV', ar: 'تلفاز ذكي', en: 'Smart TV' },
    { icon: 'samsung', fr: 'Samsung', ar: 'سامسونج', en: 'Samsung' },
    { icon: 'lg', fr: 'LG', ar: 'إل جي', en: 'LG' },
    { icon: 'androidtv', fr: 'Android TV', ar: 'أندرويد TV', en: 'Android TV' },
    { icon: 'firetv', fr: 'Fire TV', ar: 'فاير TV', en: 'Fire TV' },
    { icon: 'phone', fr: 'Smartphone', ar: 'هاتف ذكي', en: 'Smartphone' },
    { icon: 'tablet', fr: 'Tablette', ar: 'جهاز لوحي', en: 'Tablet' },
    { icon: 'pc', fr: 'PC / Mac', ar: 'حاسوب', en: 'PC / Mac' },
  ],
  faq: [
    { q: { fr: 'Combien de temps prend l’activation ?', ar: 'كم يستغرق التفعيل؟', en: 'How long does activation take?' },
      a: { fr: 'Moins de 10 minutes après confirmation du paiement. Vous recevez vos identifiants par WhatsApp.', ar: 'أقل من 10 دقائق بعد تأكيد الأداء. تتوصل ببيانات الدخول عبر واتساب.', en: 'Under 10 minutes after payment confirmation. You receive your credentials on WhatsApp.' } },
    { q: { fr: 'Quels appareils sont compatibles ?', ar: 'ما هي الأجهزة المتوافقة؟', en: 'Which devices are supported?' },
      a: { fr: 'Smart TV (Samsung, LG), Android TV, Fire TV, smartphones, tablettes et PC.', ar: 'تلفاز ذكي (سامسونج، إل جي)، أندرويد TV، فاير TV، هواتف، أجهزة لوحية وحواسيب.', en: 'Smart TV (Samsung, LG), Android TV, Fire TV, phones, tablets and PC.' } },
    { q: { fr: 'Comment payer ?', ar: 'كيف أؤدي؟', en: 'How do I pay?' },
      a: { fr: 'Par virement bancaire. Après le virement, envoyez le reçu sur WhatsApp et l’abonnement est activé.', ar: 'عن طريق تحويل بنكي. بعد التحويل أرسل الوصل على واتساب ويتم التفعيل.', en: 'By bank transfer. Send the receipt on WhatsApp and the subscription is activated.' } },
    { q: { fr: 'Puis-je changer d’appareil ?', ar: 'هل يمكنني تغيير الجهاز؟', en: 'Can I change device?' },
      a: { fr: 'Oui, votre abonnement fonctionne sur tout appareil compatible. Le nombre d’écrans simultanés dépend du forfait.', ar: 'نعم، الاشتراك يعمل على أي جهاز متوافق. عدد الشاشات المتزامنة حسب العرض.', en: 'Yes, it works on any compatible device. Simultaneous screens depend on the plan.' } },
    { q: { fr: 'Que se passe-t-il à l’expiration ?', ar: 'ماذا يحدث عند انتهاء المدة؟', en: 'What happens at expiry?' },
      a: { fr: 'Vous pouvez renouveler en un clic depuis votre espace client, vos réglages sont conservés.', ar: 'يمكنك التجديد بضغطة واحدة من حسابك، مع الحفاظ على الإعدادات.', en: 'Renew in one click from your account; your settings are kept.' } },
    { q: { fr: 'Y a-t-il un essai gratuit ?', ar: 'هل هناك تجربة مجانية؟', en: 'Is there a free trial?' },
      a: { fr: 'Un test de 24h est possible sur demande via WhatsApp.', ar: 'يمكن تجربة 24 ساعة عند الطلب عبر واتساب.', en: 'A 24h test is available on request via WhatsApp.' } },
  ],
  testimonials: [
    { name: 'Youssef B.', city: 'Casablanca', rating: 5, text: { fr: 'Installation faite en 5 minutes, image impeccable même le soir.', ar: 'التثبيت في 5 دقائق والصورة ممتازة حتى في الليل.', en: 'Set up in 5 minutes, perfect picture even at night.' } },
    { name: 'Salma R.', city: 'Rabat', rating: 5, text: { fr: 'Le support répond vite sur WhatsApp. J’ai renouvelé sans souci.', ar: 'الدعم كيجاوب بسرعة على واتساب، جددت بلا مشكل.', en: 'Support answers fast on WhatsApp. Renewed without any issue.' } },
    { name: 'Karim E.', city: 'Marrakech', rating: 4, text: { fr: 'Bon rapport qualité-prix, surtout le forfait 12 mois.', ar: 'جودة مقابل الثمن مزيانة، خاصة عرض 12 شهر.', en: 'Good value, especially the 12-month plan.' } },
    { name: 'Nadia F.', city: 'Tanger', rating: 5, text: { fr: 'Ça marche sur la Smart TV et le téléphone en même temps.', ar: 'كيخدم على التلفاز والهاتف فنفس الوقت.', en: 'Works on the Smart TV and phone at the same time.' } },
  ],
  payments: { bank_transfer: true, cash_on_delivery: true, gateway: false },
  bank: {
    is_demo: true,
    bank_name: 'Attijariwafa Bank (démo)',
    account_name: 'Premium IPTV SARL (démo)',
    rib: '007 780 000123456789012 34',
    iban: 'MA64 0077 8000 0123 4567 8901 234',
    note: 'Coordonnées de démonstration : ne pas utiliser pour un vrai virement. À remplacer par vos coordonnées bancaires dans Admin > Contenu & paramètres.',
  },
  gateway_note: 'Passerelle en ligne non activée. Le module est prêt (voir README) mais nécessite un compte marchand.',
};

const PLANS = [
  { slug: '1-mois', fr: '1 Mois', ar: 'شهر واحد', en: '1 Month', months: 1, price: 9900, devices: 1, popular: false, order: 1,
    features: {
      fr: ['15 000+ chaînes', 'Films et séries VOD', 'Qualité 4K / FHD', '1 appareil', 'Support WhatsApp'],
      ar: ['أكثر من 15000 قناة', 'أفلام ومسلسلات VOD', 'جودة 4K / FHD', 'جهاز واحد', 'دعم واتساب'],
      en: ['15,000+ channels', 'Movies & series VOD', '4K / FHD quality', '1 device', 'WhatsApp support'],
    } },
  { slug: '6-mois', fr: '6 Mois', ar: '6 أشهر', en: '6 Months', months: 6, price: 24900, devices: 2, popular: true, order: 2,
    features: {
      fr: ['15 000+ chaînes', 'Films et séries VOD', 'Qualité 4K / FHD', '2 appareils', 'Support prioritaire', 'Multi-écrans'],
      ar: ['أكثر من 15000 قناة', 'أفلام ومسلسلات VOD', 'جودة 4K / FHD', 'جهازان', 'دعم أولوي', 'عدة شاشات'],
      en: ['15,000+ channels', 'Movies & series VOD', '4K / FHD quality', '2 devices', 'Priority support', 'Multi-screen'],
    } },
  { slug: '12-mois', fr: '12 Mois', ar: '12 شهر', en: '12 Months', months: 12, price: 39900, devices: 3, popular: false, order: 3,
    features: {
      fr: ['15 000+ chaînes', 'Films et séries VOD', 'Qualité 4K / FHD', '3 appareils', 'Support prioritaire', 'Multi-écrans'],
      ar: ['أكثر من 15000 قناة', 'أفلام ومسلسلات VOD', 'جودة 4K / FHD', '3 أجهزة', 'دعم أولوي', 'عدة شاشات'],
      en: ['15,000+ channels', 'Movies & series VOD', '4K / FHD quality', '3 devices', 'Priority support', 'Multi-screen'],
    } },
];

async function seedSettings() {
  for (const [key, value] of Object.entries(SETTINGS)) {
    if (!(await get('SELECT 1 FROM settings WHERE key = ?', [key]))) await setSetting(key, value);
  }
}

async function seedPlans() {
  for (const p of PLANS) {
    if (await get('SELECT 1 FROM plans WHERE slug = ?', [p.slug])) continue;
    await run(`INSERT INTO plans (slug, name_fr, name_ar, name_en, months, price_centimes, devices, features, is_popular, is_active, sort_order)
      VALUES (?,?,?,?,?,?,?,?::jsonb,?,true,?)`,
      [p.slug, p.fr, p.ar, p.en, p.months, p.price, p.devices, JSON.stringify(p.features), p.popular, p.order]);
  }
}

async function seedPromos() {
  const promos = [
    { code: 'BIENVENUE10', type: 'percent', value: 10, min: 0, max: 0, expires: null, active: true },
    { code: 'IPTV50', type: 'fixed', value: 5000, min: 20000, max: 100, expires: null, active: true },
    { code: 'NOEL2026', type: 'percent', value: 15, min: 0, max: 50, expires: '2027-01-05T23:59:59.000Z', active: true },
  ];
  for (const p of promos) {
    if (await get('SELECT 1 FROM promos WHERE code = ?', [p.code])) continue;
    await run('INSERT INTO promos (code, type, value, min_total_centimes, max_uses, expires_at, is_active) VALUES (?,?,?,?,?,?,?)',
      [p.code, p.type, p.value, p.min, p.max, p.expires, p.active]);
  }
}

async function seedUsers() {
  const users = [
    { email: (process.env.ADMIN_EMAIL || 'Rajawifoor@gmail.com').toLowerCase(), password: process.env.ADMIN_PASSWORD || 'Admin1234!', name: 'Administrateur', whatsapp: '+212640300009', role: 'admin' },
    { email: 'client@demo.ma', password: 'Client1234!', name: 'Youssef Bennani', whatsapp: '+212661234567', role: 'customer' },
    { email: 'salma@demo.ma', password: 'Client1234!', name: 'Salma Raihani', whatsapp: '+212662345678', role: 'customer' },
    { email: 'karim@demo.ma', password: 'Client1234!', name: 'Karim El Amrani', whatsapp: '+212663456789', role: 'customer' },
    { email: 'nadia@demo.ma', password: 'Client1234!', name: 'Nadia Fassi', whatsapp: '+212664567890', role: 'customer' },
  ];
  const ids = {};
  for (const u of users) {
    const existing = await get('SELECT id, password_hash FROM users WHERE email = ?', [u.email]);
    if (existing) {
      // Le mot de passe admin vient de la variable d'environnement ADMIN_PASSWORD :
      // si elle a changé, on réaligne le compte admin en base.
      if (u.role === 'admin' && !verifyPassword(u.password, existing.password_hash)) {
        await run('UPDATE users SET password_hash = ?, role = ?, whatsapp = ? WHERE id = ?',
          [hashPassword(u.password), 'admin', u.whatsapp, existing.id]);
        console.log('Mot de passe admin realigne sur ADMIN_PASSWORD.');
      }
      ids[u.email] = existing.id;
      continue;
    }
    const id = crypto.randomUUID();
    await run('INSERT INTO users (id, email, password_hash, full_name, whatsapp, role, created_at) VALUES (?,?,?,?,?,?,?)',
      [id, u.email, hashPassword(u.password), u.name, u.whatsapp, u.role, daysAgo(120)]);
    ids[u.email] = id;
  }
  return ids;
}

async function seedOrders(ids) {
  const existing = await get('SELECT COUNT(*) AS c FROM orders');
  if (Number(existing.c) > 0) return;
  const planRows = await all('SELECT * FROM plans');
  const plans = Object.fromEntries(planRows.map((p) => [p.slug, p]));
  const demo = [
    { email: 'client@demo.ma', plan: '6-mois', status: 'activated', method: 'bank_transfer', created: 40, paid: 40, activated: 40 },
    { email: 'salma@demo.ma', plan: '1-mois', status: 'activated', method: 'bank_transfer', created: 12, paid: 12, activated: 12 },
    { email: 'karim@demo.ma', plan: '12-mois', status: 'activated', method: 'bank_transfer', created: 70, paid: 70, activated: 69 },
    { email: 'nadia@demo.ma', plan: '1-mois', status: 'expired', method: 'bank_transfer', created: 95, paid: 95, activated: 95 },
    { email: 'client@demo.ma', plan: '1-mois', status: 'pending', method: 'cash_on_delivery', created: 1, paid: null, activated: null },
    { email: 'salma@demo.ma', plan: '6-mois', status: 'pending', method: 'bank_transfer', created: 2, paid: null, activated: null, promo: 'BIENVENUE10', discount: 2490 },
    { email: 'karim@demo.ma', plan: '1-mois', status: 'paid', method: 'bank_transfer', created: 1, paid: 0, activated: null, ref: 'VIR-2026-8821' },
    { email: 'nadia@demo.ma', plan: '12-mois', status: 'activated', method: 'bank_transfer', created: 5, paid: 5, activated: 5 },
  ];
  const names = { 'client@demo.ma': 'Youssef Bennani', 'salma@demo.ma': 'Salma Raihani', 'karim@demo.ma': 'Karim El Amrani', 'nadia@demo.ma': 'Nadia Fassi' };
  const phones = { 'client@demo.ma': '+212661234567', 'salma@demo.ma': '+212662345678', 'karim@demo.ma': '+212663456789', 'nadia@demo.ma': '+212664567890' };
  let counter = 1000;
  for (const o of demo) {
    const plan = plans[o.plan];
    const id = `CMD-2026-${counter += 1}`;
    const subtotal = plan.price_centimes;
    const discount = o.discount || 0;
    const total = subtotal - discount;
    await run(`INSERT INTO orders (id, user_id, plan_id, plan_snapshot, customer_name, customer_email, customer_whatsapp,
        subtotal_centimes, discount_centimes, total_centimes, promo_code, payment_method, status, payment_reference, created_at, updated_at, paid_at, activated_at)
      VALUES (?,?,?,?::jsonb,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
      id, ids[o.email], plan.id,
      JSON.stringify({ name: { fr: plan.name_fr, ar: plan.name_ar, en: plan.name_en }, months: plan.months, price_centimes: plan.price_centimes, devices: plan.devices }),
      names[o.email], o.email, phones[o.email], subtotal, discount, total, o.promo || null,
      o.method, o.status, o.ref || null, daysAgo(o.created), daysAgo(o.created),
      o.paid !== null ? daysAgo(o.paid) : null,
      o.activated !== null ? daysAgo(o.activated) : null,
    ]);
    if (o.status === 'activated' || o.status === 'expired') {
      const start = daysAgo(o.activated);
      const ends = addMonths(start, plan.months);
      await run(`INSERT INTO subscriptions (user_id, customer_email, order_id, plan_id, status, starts_at, ends_at, devices, created_at)
        VALUES (?,?,?,?,?,?,?,?,?)`,
        [ids[o.email], o.email, id, plan.id, o.status === 'expired' ? 'expired' : 'active', start, ends, plan.devices, start]);
    }
  }
  await run('INSERT INTO notifications (type, order_id, message) VALUES (?,?,?)',
    ['order_created', 'CMD-2026-1006', 'Nouvelle commande CMD-2026-1006 — Salma Raihani — 224,10 MAD']);
}

async function seedDemo() {
  await seedSettings();
  await seedPlans();
  await seedPromos();
  const ids = await seedUsers();
  await seedOrders(ids);
  console.log('Seed terminé. Admin:', process.env.ADMIN_EMAIL || 'Rajawifoor@gmail.com');
}

if (require.main === module) {
  require('./db').migrate().then(seedDemo).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
}


// Aligne systematiquement le compte admin sur ADMIN_EMAIL / ADMIN_PASSWORD,
// meme quand la base est deja initialisee (Render : variable d'environnement = source de verite).
async function ensureAdminUser() {
  const email = (process.env.ADMIN_EMAIL || 'Rajawifoor@gmail.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'Admin1234!';
  const existing = await get('SELECT id, password_hash, role FROM users WHERE email = ?', [email]);
  if (!existing) {
    const id = crypto.randomUUID();
    await run('INSERT INTO users (id, email, password_hash, full_name, whatsapp, role, created_at) VALUES (?,?,?,?,?,?,?)',
      [id, email, hashPassword(password), 'Administrateur', '+212640300009', 'admin', new Date()]);
    console.log('Compte admin cree:', email);
    return id;
  }
  if (existing.role !== 'admin' || !verifyPassword(password, existing.password_hash)) {
    await run('UPDATE users SET password_hash = ?, role = ? WHERE id = ?', [hashPassword(password), 'admin', existing.id]);
    console.log('Mot de passe admin realigne sur ADMIN_PASSWORD.');
  }
  return existing.id;
}

module.exports = { seedDemo, ensureAdminUser };
