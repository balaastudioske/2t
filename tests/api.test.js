'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createStaticServer } = require('../scripts/local-server');

let server;
let baseUrl;

test.before(async () => {
  server = createStaticServer();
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
});

test('serves static pages, catalog JSON, and images with security headers', async () => {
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

  const catRes = await fetch(`${baseUrl}/data/catalog.json`);
  assert.equal(catRes.status, 200);
  const catalog = await catRes.json();
  assert.ok(Array.isArray(catalog.discography) && catalog.discography.length === 9);
  assert.ok(Array.isArray(catalog.fashionProducts) && catalog.fashionProducts.length === 17);

  for (const imgFile of ['2t-logo.jpg', '2t-stage-peace-love.jpg', '2t-office-first-aid.jpg', 'merch-peace-love-tees.jpg', 'shoe-campus-suede.jpg']) {
    const r = await fetch(`${baseUrl}/images/${imgFile}`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /image\/jpeg/);
  }
});

test('handles malformed URI and SPA pillar routes cleanly', async () => {
  const badUri = await fetch(`${baseUrl}/%E0%A4%A`);
  assert.equal(badUri.status, 400);

  const musicRoute = await fetch(`${baseUrl}/music`);
  assert.equal(musicRoute.status, 200);
  assert.match(await musicRoute.text(), /2T REGGAE MAN/i);
});
