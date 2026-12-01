'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createAppServer } = require('../server');

let server;
let baseUrl;
let tempDir;

test.before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), '2t-reggae-test-'));
  const storePath = path.join(tempDir, 'store.json');
  server = createAppServer({ storePath, adminPin: 'TESTPIN', sessionSecret: 'test-secret-123' });

  await new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('serves static pages and assets with security headers', async () => {
  const res = await fetch(`${baseUrl}/`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
  const html = await res.text();
  assert.match(html, /2T REGGAE MAN/i);

  const adminRes = await fetch(`${baseUrl}/admin`);
  assert.equal(adminRes.status, 200);
  assert.match(await adminRes.text(), /Management Desk/i);

  const jsRes = await fetch(`${baseUrl}/js/app.js`);
  assert.equal(jsRes.status, 200);

  const imgRes = await fetch(`${baseUrl}/images/hero-2t-reggae.svg`);
  assert.equal(imgRes.status, 200);
  assert.match(imgRes.headers.get('content-type'), /image\/svg\+xml/);

  const logoRes = await fetch(`${baseUrl}/images/2t-logo.jpg`);
  assert.equal(logoRes.status, 200);
  assert.match(logoRes.headers.get('content-type'), /image\/jpeg/);

  for (const imgFile of ['2t-stage-peace-love.jpg', '2t-office-first-aid.jpg', 'merch-peace-love-tees.jpg', 'shoe-campus-suede.jpg']) {
    const r = await fetch(`${baseUrl}/images/${imgFile}`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /image\/jpeg/);
  }
});

test('GET /api/health and GET /api/catalog return valid data', async () => {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');

  const catRes = await fetch(`${baseUrl}/api/catalog`);
  assert.equal(catRes.status, 200);
  const catalog = await catRes.json();
  assert.ok(Array.isArray(catalog.discography) && catalog.discography.length === 9);
  assert.ok(Array.isArray(catalog.fashionProducts) && catalog.fashionProducts.length === 18);

  const badUri = await fetch(`${baseUrl}/%E0%A4%A`);
  assert.equal(badUri.status, 400);
});

test('POST /api/bookings validates and persists booking', async () => {
  const bad = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Only Name' })
  });
  assert.equal(bad.status, 400);

  const res = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tier: 'Full Live Reggae Band',
      name: 'Zanzibar Reggae Fest',
      contact: '+255700111222',
      location: 'Tanzania — Dar es Salaam / Zanzibar',
      eventDate: '2026-12-15',
      audienceSize: 'Large Concert / Festival (500+)',
      soundSystem: 'Venue provides PA & backline',
      budgetRange: '$2,000 – $5,000+'
    })
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.match(body.reference, /^BK-[A-F0-9]{6}$/);
  assert.match(body.whatsappUrl, /wa\.me\/250788519849/);
});

test('POST /api/health-callbacks enforces consent and strips non-whitelisted fields', async () => {
  const res = await fetch(`${baseUrl}/api/health-callbacks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Amina K.',
      phone: '+250788000111',
      location: 'Rwanda — Kigali',
      category: 'Vital Signs & Chronic Care Monitoring',
      callbackWindow: 'Morning (8:00 AM – 12:00 PM EAT)',
      consentConfirmed: true,
      sensitiveMedicalRecord: 'MUST_BE_IGNORED'
    })
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.match(body.reference, /^HC-[A-F0-9]{6}$/);
  assert.equal('sensitiveMedicalRecord' in body.record, false);
});

test('POST /api/orders calculates authoritative server-side totals', async () => {
  const res = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'David M.',
      customerContact: '+254712345678',
      deliveryAddress: 'Westlands, Nairobi',
      shippingZone: 'nairobi',
      gateway: 'M-Pesa',
      currency: 'KES',
      items: [
        { id: 'p1', size: 'EU 42', qty: 2, priceUSD: 1 } // fake priceUSD must be ignored
      ]
    })
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.match(body.reference, /^ORD-[A-F0-9]{6}$/);
  // p1 is $58 x 2 = $116 + $12 Nairobi shipping = $128
  assert.equal(body.record.subtotalUSD, 116);
  assert.equal(body.record.shippingFeeUSD, 12);
  assert.equal(body.record.totalUSD, 128);
});

test('POST /api/tourism-inquiries and /api/donations persist and update /api/stats', async () => {
  const tr = await fetch(`${baseUrl}/api/tourism-inquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      experienceTitle: 'Bugesera & Nyamata Heritage Trail',
      name: 'Sarah L.',
      contact: 'sarah@example.com',
      preferredDate: '2026-12-20',
      travelers: 3,
      notes: 'Interested in Rastafari Garden'
    })
  });
  assert.equal(tr.status, 201);

  const don = await fetch(`${baseUrl}/api/donations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      donorName: 'Jean-Paul',
      donorContact: '+250788999000',
      amountUSD: 50,
      currency: 'RWF',
      paymentMethod: 'MTN MoMo'
    })
  });
  assert.equal(don.status, 201);

  const statsRes = await fetch(`${baseUrl}/api/stats`);
  const stats = await statsRes.json();
  assert.equal(stats.bookingsCount, 1);
  assert.equal(stats.ordersCount, 1);
  assert.equal(stats.tourismInquiriesCount, 1);
  assert.equal(stats.donationsCount, 1);
  assert.equal(stats.totalSupportUSD, 50);
});

test('Admin auth, status update, CSV export, and delete workflow', async () => {
  const unauth = await fetch(`${baseUrl}/api/admin/submissions`);
  assert.equal(unauth.status, 401);

  const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: 'WRONG' })
  });
  assert.equal(badLogin.status, 401);

  const login = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: 'TESTPIN' })
  });
  assert.equal(login.status, 200);
  const { token } = await login.json();

  const subsRes = await fetch(`${baseUrl}/api/admin/submissions`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(subsRes.status, 200);
  const subs = await subsRes.json();
  assert.equal(subs.summary.orders, 1);
  const orderId = subs.data.orders[0].id;

  const patchRes = await fetch(`${baseUrl}/api/admin/submissions/orders/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status: 'confirmed', notes: 'Dispatched via courier' })
  });
  assert.equal(patchRes.status, 200);
  const patched = await patchRes.json();
  assert.equal(patched.record.status, 'confirmed');

  const queryTokenBlocked = await fetch(`${baseUrl}/api/admin/export?format=csv&type=orders&token=${encodeURIComponent(token)}`);
  assert.equal(queryTokenBlocked.status, 401);

  const csvRes = await fetch(`${baseUrl}/api/admin/export?format=csv&type=orders`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(csvRes.status, 200);
  const csv = await csvRes.text();
  assert.match(csv, new RegExp(orderId));

  const delRes = await fetch(`${baseUrl}/api/admin/submissions/orders/${orderId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(delRes.status, 200);
});

test('Admin login brute-force protection returns 429 after repeated failures', async () => {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'BADPIN' })
    });
    assert.equal(r.status, 401);
  }
  const blocked = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: 'BADPIN' })
  });
  assert.equal(blocked.status, 429);
});
