'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

// ---------------------------------------------------------------------------
// 1. ENVIRONMENT & PATH CONFIGURATION
// ---------------------------------------------------------------------------
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const CATALOG_PATH = path.join(DATA_DIR, 'catalog.json');

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, '.env'));

const DEFAULT_STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), '2t-reggae-store.json')
  : path.join(DATA_DIR, 'store.json');
const WHATSAPP_NUMBER = '250788519849';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2'
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt']);
const VALID_COLLECTIONS = new Set(['bookings', 'healthCallbacks', 'orders', 'tourismInquiries', 'donations']);
const VALID_STATUSES = new Set(['new', 'contacted', 'confirmed', 'completed', 'archived']);

// ---------------------------------------------------------------------------
// 2. DATA STORE & CATALOG HELPERS
// ---------------------------------------------------------------------------
function loadCatalog() {
  return JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
}

function createEmptyStore() {
  return {
    bookings: [],
    healthCallbacks: [],
    orders: [],
    tourismInquiries: [],
    donations: []
  };
}

function createStoreManager(storePath) {
  let memoryFallback = createEmptyStore();
  try {
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    if (!fs.existsSync(storePath)) {
      fs.writeFileSync(storePath, JSON.stringify(createEmptyStore(), null, 2), 'utf8');
    }
  } catch {
    // Read-only filesystem fallback
  }

  function read() {
    try {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      return { ...createEmptyStore(), ...parsed };
    } catch {
      return memoryFallback;
    }
  }

  function write(data) {
    memoryFallback = data;
    try {
      const tmpPath = `${storePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmpPath, storePath);
    } catch {
      // Read-only filesystem fallback (data stays in memoryFallback for warm lambda)
    }
  }

  return { read, write };
}

function generateRef(prefix) {
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${token}`;
}

function sanitizeString(val, maxLen = 300) {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/[\u0000-\u001F\u007F]/g, '').slice(0, maxLen);
}

function formatPrice(usdAmount, currency, rates) {
  const cfg = rates[currency] || rates.USD;
  const converted = Math.round(usdAmount * cfg.rate);
  return `${cfg.symbol}${converted.toLocaleString('en-US')}`;
}

// ---------------------------------------------------------------------------
// 3. AUTHENTICATION (HMAC-SHA256 SIGNED TOKENS) & RATE LIMITER
// ---------------------------------------------------------------------------
function signAdminToken(secret) {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + 12 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token, secret) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function timingSafePinMatch(input, expected) {
  const hashA = crypto.createHash('sha256').update(String(input)).digest();
  const hashB = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function createRateLimiter(maxPerWindow = 60, windowMs = 60_000) {
  const hits = new Map();
  return {
    isAllowed(ip) {
      const now = Date.now();
      const windowStart = now - windowMs;
      const recent = (hits.get(ip) || []).filter(ts => ts > windowStart);
      if (recent.length >= maxPerWindow) {
        hits.set(ip, recent);
        return false;
      }
      recent.push(now);
      hits.set(ip, recent);
      return true;
    },
    reset(ip) {
      hits.delete(ip);
    }
  };
}

// ---------------------------------------------------------------------------
// 4. HTTP HELPERS
// ---------------------------------------------------------------------------
const CSP_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
  "font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com",
  "img-src 'self' data: https://i.ytimg.com",
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join('; ');

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Content-Security-Policy', CSP_POLICY);
}

function sendJson(req, res, statusCode, data) {
  setSecurityHeaders(res);
  const body = Buffer.from(JSON.stringify(data), 'utf8');
  const acceptEncoding = req.headers['accept-encoding'] || '';
  if (!process.env.VERCEL && acceptEncoding.includes('gzip') && body.length > 512) {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Encoding': 'gzip',
      'Cache-Control': 'no-store'
    });
    res.end(zlib.gzipSync(body));
  } else {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': body.length,
      'Cache-Control': 'no-store'
    });
    res.end(body);
  }
}

function readJsonBody(req, maxBytes = 65536) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(req, res, filePath) {
  const publicRoot = path.resolve(PUBLIC_DIR);
  const resolved = path.resolve(filePath);
  if (resolved !== publicRoot && !resolved.startsWith(publicRoot + path.sep)) {
    setSecurityHeaders(res);
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  // Block hidden dotfiles (e.g. .env, .htaccess)
  if (path.basename(resolved).startsWith('.')) {
    setSecurityHeaders(res);
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(resolved, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const cacheControl = ext === '.html' ? 'no-cache' : 'public, max-age=3600';
    setSecurityHeaders(res);

    const acceptEncoding = req.headers['accept-encoding'] || '';
    if (COMPRESSIBLE_EXTS.has(ext) && acceptEncoding.includes('gzip')) {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Encoding': 'gzip',
        'Cache-Control': cacheControl
      });
      fs.createReadStream(resolved).pipe(zlib.createGzip()).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'Cache-Control': cacheControl
      });
      fs.createReadStream(resolved).pipe(res);
    }
  });
}

function toCsv(rows) {
  if (!rows.length) return '';
  const headers = Array.from(new Set(rows.flatMap(r => Object.keys(r))));
  const escape = val => {
    const str = typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val ?? '');
    return `"${str.replace(/"/g, '""')}"`;
  };
  return [headers.join(','), ...rows.map(r => headers.map(h => escape(r[h])).join(','))].join('\r\n');
}

// ---------------------------------------------------------------------------
// 5. SERVER & REQUEST HANDLER FACTORY
// ---------------------------------------------------------------------------
function createRequestHandler(options = {}) {
  const storePath = options.storePath || DEFAULT_STORE_PATH;
  const adminPin = options.adminPin || process.env.ADMIN_PIN || '2T2026';
  const sessionSecret = options.sessionSecret || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
  const store = createStoreManager(storePath);
  const catalog = loadCatalog();
  const apiLimiter = createRateLimiter(options.maxRequestsPerMinute || 90, 60_000);
  const loginLimiter = createRateLimiter(options.maxLoginAttempts || 5, 15 * 60_000);
  const startedAt = Date.now();

  if (process.env.NODE_ENV === 'production' && !options.adminPin && !process.env.ADMIN_PIN) {
    console.warn('[SECURITY WARN] ADMIN_PIN is not set in .env; using default local PIN. Set ADMIN_PIN in .env before public deployment.');
  }

  return async (req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    const method = req.method.toUpperCase();
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') || req.socket?.remoteAddress || 'unknown';

    // Handle CORS preflight cleanly if needed
    if (method === 'OPTIONS') {
      setSecurityHeaders(res);
      res.writeHead(204);
      res.end();
      return;
    }

    // API Routes
    if (pathname.startsWith('/api/')) {
      if (method === 'POST' && !apiLimiter.isAllowed(clientIp)) {
        return sendJson(req, res, 429, { error: 'Too many requests. Please wait a moment and try again.' });
      }

      try {
        // 1. Health check
        if (pathname === '/api/health' && method === 'GET') {
          return sendJson(req, res, 200, {
            status: 'ok',
            service: '2T Reggae Man Official Platform',
            uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
            timestamp: new Date().toISOString()
          });
        }

        // 2. Public Catalog
        if (pathname === '/api/catalog' && method === 'GET') {
          return sendJson(req, res, 200, catalog);
        }

        // 3. Public Community Impact Stats (non-PII aggregates)
        if (pathname === '/api/stats' && method === 'GET') {
          const db = store.read();
          const totalSupportUSD = db.donations.reduce((sum, d) => sum + (Number(d.amountUSD) || 0), 0);
          return sendJson(req, res, 200, {
            bookingsCount: db.bookings.length,
            ordersCount: db.orders.length,
            tourismInquiriesCount: db.tourismInquiries.length,
            donationsCount: db.donations.length,
            totalSupportUSD
          });
        }

        // 4. Live Music Booking Request
        if (pathname === '/api/bookings' && method === 'POST') {
          const body = await readJsonBody(req);
          const name = sanitizeString(body.name, 120);
          const contact = sanitizeString(body.contact, 120);
          const tier = sanitizeString(body.tier, 80) || 'Solo Acoustic Guitar Set';
          const location = sanitizeString(body.location, 120);
          const eventDate = sanitizeString(body.eventDate, 30);

          if (!name || !contact || !location || !eventDate) {
            return sendJson(req, res, 400, { error: 'Please complete all required booking fields (name, contact, location, event date).' });
          }

          const record = {
            id: generateRef('BK'),
            tier,
            name,
            contact,
            location,
            eventDate,
            audienceSize: sanitizeString(body.audienceSize, 80),
            soundSystem: sanitizeString(body.soundSystem, 80),
            budgetRange: sanitizeString(body.budgetRange, 100),
            status: 'new',
            notes: '',
            createdAt: new Date().toISOString()
          };

          const db = store.read();
          db.bookings.unshift(record);
          store.write(db);

          const waText = encodeURIComponent(
            `Hello 2T Reggae Man! Booking Ref ${record.id}: ${record.tier} in ${record.location} on ${record.eventDate} from ${record.name}.`
          );

          return sendJson(req, res, 201, {
            ok: true,
            reference: record.id,
            record,
            whatsappUrl: `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`
          });
        }

        // 5. Privacy-First Health Callback (Strictly non-clinical fields only)
        if (pathname === '/api/health-callbacks' && method === 'POST') {
          const body = await readJsonBody(req);
          const fullName = sanitizeString(body.fullName, 120);
          const phone = sanitizeString(body.phone, 40);
          const location = sanitizeString(body.location, 120);
          const category = sanitizeString(body.category, 120);
          const callbackWindow = sanitizeString(body.callbackWindow, 80);
          const consentConfirmed = Boolean(body.consentConfirmed);

          if (!fullName || !phone || !location || !category || !callbackWindow || !consentConfirmed) {
            return sendJson(req, res, 400, { error: 'All callback fields and non-emergency consent confirmation are required.' });
          }

          const record = {
            id: generateRef('HC'),
            fullName,
            phone,
            location,
            category,
            callbackWindow,
            consentConfirmed: true,
            status: 'new',
            notes: '',
            createdAt: new Date().toISOString()
          };

          const db = store.read();
          db.healthCallbacks.unshift(record);
          store.write(db);

          return sendJson(req, res, 201, {
            ok: true,
            reference: record.id,
            record
          });
        }

        // 6. Fashion Storefront Order Checkout (Server-validated pricing)
        if (pathname === '/api/orders' && method === 'POST') {
          const body = await readJsonBody(req);
          const customerName = sanitizeString(body.customerName, 120);
          const customerContact = sanitizeString(body.customerContact, 120);
          const deliveryAddress = sanitizeString(body.deliveryAddress, 240);
          const shippingZoneId = sanitizeString(body.shippingZone, 40) || 'kigali';
          const currency = catalog.currencyRates[body.currency] ? body.currency : 'USD';
          const gateway = sanitizeString(body.gateway, 100) || 'M-Pesa';
          const rawItems = Array.isArray(body.items) ? body.items : [];

          if (!customerName || !customerContact || !deliveryAddress) {
            return sendJson(req, res, 400, { error: 'Please provide your name, phone/email, and delivery address.' });
          }
          if (rawItems.length === 0) {
            return sendJson(req, res, 400, { error: 'Your shopping bag is empty.' });
          }

          const validatedItems = [];
          let subtotalUSD = 0;
          for (const reqItem of rawItems) {
            const prod = catalog.fashionProducts.find(p => p.id === reqItem.id);
            const qty = Math.max(1, Math.min(20, parseInt(reqItem.qty, 10) || 1));
            if (!prod) continue;
            const size = prod.sizes.includes(reqItem.size) ? reqItem.size : prod.sizes[0];
            subtotalUSD += prod.priceUSD * qty;
            validatedItems.push({
              id: prod.id,
              name: prod.name,
              size,
              qty,
              unitPriceUSD: prod.priceUSD,
              lineTotalUSD: prod.priceUSD * qty
            });
          }

          if (validatedItems.length === 0) {
            return sendJson(req, res, 400, { error: 'No valid products found in order.' });
          }

          const zone = catalog.shippingZones.find(z => z.id === shippingZoneId) || catalog.shippingZones[0];
          const totalUSD = subtotalUSD + zone.feeUSD;
          const displayTotal = formatPrice(totalUSD, currency, catalog.currencyRates);

          const record = {
            id: generateRef('ORD'),
            customerName,
            customerContact,
            deliveryAddress,
            shippingZone: zone.label,
            gateway,
            currency,
            items: validatedItems,
            subtotalUSD,
            shippingFeeUSD: zone.feeUSD,
            totalUSD,
            displayTotal,
            status: 'new',
            notes: '',
            createdAt: new Date().toISOString()
          };

          const db = store.read();
          db.orders.unshift(record);
          store.write(db);

          const itemSummary = validatedItems.map(i => `${i.qty}x ${i.name} (${i.size})`).join(', ');
          const waText = encodeURIComponent(
            `Hello 2T Style! Order ${record.id} — ${itemSummary}. Total: ${displayTotal} via ${gateway}. Delivery: ${zone.label}, ${deliveryAddress}. Name: ${customerName}.`
          );

          return sendJson(req, res, 201, {
            ok: true,
            reference: record.id,
            record,
            whatsappUrl: `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`
          });
        }

        // 7. Tourism Experience Inquiry
        if (pathname === '/api/tourism-inquiries' && method === 'POST') {
          const body = await readJsonBody(req);
          const experienceTitle = sanitizeString(body.experienceTitle, 160);
          const name = sanitizeString(body.name, 120);
          const contact = sanitizeString(body.contact, 120);
          const preferredDate = sanitizeString(body.preferredDate, 30);
          const travelers = Math.max(1, Math.min(50, parseInt(body.travelers, 10) || 1));
          const notes = sanitizeString(body.notes, 500);

          if (!experienceTitle || !name || !contact || !preferredDate) {
            return sendJson(req, res, 400, { error: 'Please complete your name, contact, and preferred travel date.' });
          }

          const record = {
            id: generateRef('TR'),
            experienceTitle,
            name,
            contact,
            preferredDate,
            travelers,
            customerNotes: notes,
            status: 'new',
            notes: '',
            createdAt: new Date().toISOString()
          };

          const db = store.read();
          db.tourismInquiries.unshift(record);
          store.write(db);

          const waText = encodeURIComponent(
            `Hello 2T! Tourism Inquiry ${record.id}: "${experienceTitle}" for ${travelers} traveler(s) around ${preferredDate}. Name: ${name}.`
          );

          return sendJson(req, res, 201, {
            ok: true,
            reference: record.id,
            record,
            whatsappUrl: `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`
          });
        }

        // 8. Support / Outreach Patronage Pledge
        if (pathname === '/api/donations' && method === 'POST') {
          const body = await readJsonBody(req);
          const donorName = sanitizeString(body.donorName, 120) || 'Anonymous';
          const donorContact = sanitizeString(body.donorContact, 120);
          const amountUSD = Number(body.amountUSD);
          const currency = catalog.currencyRates[body.currency] ? body.currency : 'USD';
          const paymentMethod = sanitizeString(body.paymentMethod, 60) || 'M-Pesa';

          if (!donorContact || !Number.isFinite(amountUSD) || amountUSD < 1 || amountUSD > 100000) {
            return sendJson(req, res, 400, { error: 'Please provide valid contact details and a contribution amount ($1–$100,000).' });
          }

          const displayAmount = formatPrice(amountUSD, currency, catalog.currencyRates);
          const record = {
            id: generateRef('SUP'),
            donorName,
            donorContact,
            amountUSD,
            currency,
            displayAmount,
            paymentMethod,
            status: 'new',
            notes: '',
            createdAt: new Date().toISOString()
          };

          const db = store.read();
          db.donations.unshift(record);
          store.write(db);

          return sendJson(req, res, 201, {
            ok: true,
            reference: record.id,
            record
          });
        }

        // 9. Admin Login (with dedicated brute-force protection)
        if (pathname === '/api/admin/login' && method === 'POST') {
          if (!loginLimiter.isAllowed(clientIp)) {
            res.setHeader('Retry-After', '900');
            return sendJson(req, res, 429, { error: 'Too many failed login attempts. Please try again in 15 minutes.' });
          }
          const body = await readJsonBody(req);
          const pin = sanitizeString(body.pin, 64);
          if (!timingSafePinMatch(pin, adminPin)) {
            return sendJson(req, res, 401, { error: 'Invalid management PIN.' });
          }
          loginLimiter.reset(clientIp);
          const token = signAdminToken(sessionSecret);
          return sendJson(req, res, 200, { ok: true, token });
        }

        // 10. Protected Admin Routes (Bearer header only — no query-string tokens)
        if (pathname.startsWith('/api/admin/')) {
          const authHeader = req.headers.authorization || '';
          const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
          if (!verifyAdminToken(token, sessionSecret)) {
            return sendJson(req, res, 401, { error: 'Unauthorized. Please sign in to the Management Desk.' });
          }

          if (pathname === '/api/admin/submissions' && method === 'GET') {
            const db = store.read();
            return sendJson(req, res, 200, {
              summary: {
                bookings: db.bookings.length,
                healthCallbacks: db.healthCallbacks.length,
                orders: db.orders.length,
                tourismInquiries: db.tourismInquiries.length,
                donations: db.donations.length,
                totalRevenueUSD: db.orders.reduce((s, o) => s + (Number(o.totalUSD) || 0), 0),
                totalSupportUSD: db.donations.reduce((s, d) => s + (Number(d.amountUSD) || 0), 0)
              },
              data: db
            });
          }

          if (pathname === '/api/admin/export' && method === 'GET') {
            const db = store.read();
            const type = parsedUrl.searchParams.get('type') || 'all';
            const format = parsedUrl.searchParams.get('format') || 'json';

            if (format === 'csv' && VALID_COLLECTIONS.has(type)) {
              const csv = toCsv(db[type]);
              setSecurityHeaders(res);
              res.writeHead(200, {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="2t-${type}-${Date.now()}.csv"`
              });
              res.end(csv);
              return;
            }

            const payload = VALID_COLLECTIONS.has(type) ? { [type]: db[type] } : db;
            setSecurityHeaders(res);
            res.writeHead(200, {
              'Content-Type': 'application/json; charset=utf-8',
              'Content-Disposition': `attachment; filename="2t-submissions-${Date.now()}.json"`
            });
            res.end(JSON.stringify(payload, null, 2));
            return;
          }

          // PATCH / DELETE /api/admin/submissions/:type/:id
          const match = pathname.match(/^\/api\/admin\/submissions\/([a-zA-Z]+)\/([A-Z0-9-]+)$/);
          if (match) {
            const [, collection, id] = match;
            if (!VALID_COLLECTIONS.has(collection)) {
              return sendJson(req, res, 400, { error: 'Unknown submission collection.' });
            }

            const db = store.read();
            const idx = db[collection].findIndex(item => item.id === id);
            if (idx === -1) {
              return sendJson(req, res, 404, { error: 'Submission not found.' });
            }

            if (method === 'PATCH') {
              const body = await readJsonBody(req);
              if (body.status && VALID_STATUSES.has(body.status)) {
                db[collection][idx].status = body.status;
              }
              if (typeof body.notes === 'string') {
                db[collection][idx].notes = sanitizeString(body.notes, 500);
              }
              db[collection][idx].updatedAt = new Date().toISOString();
              store.write(db);
              return sendJson(req, res, 200, { ok: true, record: db[collection][idx] });
            }

            if (method === 'DELETE') {
              const [removed] = db[collection].splice(idx, 1);
              store.write(db);
              return sendJson(req, res, 200, { ok: true, removedId: removed.id });
            }
          }
        }

        return sendJson(req, res, 404, { error: 'API endpoint not found.' });
      } catch (err) {
        const status = err.statusCode || 500;
        return sendJson(req, res, status, { error: err.message || 'Internal server error' });
      }
    }

    // Static Routes
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    if (pathname === '/' || pathname === '/index.html') {
      return serveStaticFile(req, res, path.join(PUBLIC_DIR, 'index.html'));
    }
    if (pathname === '/admin' || pathname === '/admin/') {
      return serveStaticFile(req, res, path.join(PUBLIC_DIR, 'admin.html'));
    }

    let decodedPathname;
    try {
      decodedPathname = decodeURIComponent(pathname);
    } catch {
      setSecurityHeaders(res);
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    const candidatePath = path.join(PUBLIC_DIR, decodedPathname);
    if (fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()) {
      return serveStaticFile(req, res, candidatePath);
    }

    // SPA fallback for pillar routes like /music, /health, /fashion, etc.
    return serveStaticFile(req, res, path.join(PUBLIC_DIR, 'index.html'));
  };
}

function createAppServer(options = {}) {
  const server = http.createServer(createRequestHandler(options));
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  return server;
}

// Start server if invoked directly
if (require.main === module) {
  const PORT = parseInt(process.env.PORT || '3000', 10);
  const HOST = process.env.HOST || '127.0.0.1';
  const server = createAppServer();

  server.listen(PORT, HOST, () => {
    console.log('');
    console.log('==============================================================');
    console.log('  2T REGGAE MAN — Official East Africa Web Platform');
    console.log('==============================================================');
    console.log(`  Website:          http://${HOST}:${PORT}`);
    console.log(`  Management Desk:  http://${HOST}:${PORT}/admin`);
    console.log(`  API Health Check: http://${HOST}:${PORT}/api/health`);
    console.log('  Press Ctrl+C to stop the server.');
    console.log('==============================================================');
    console.log('');
  });

  const shutdown = () => {
    console.log('\nShutting down 2T Reggae Man server gracefully...');
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

let cachedDefaultHandler = null;
function rootHandler(req, res) {
  if (!cachedDefaultHandler) {
    cachedDefaultHandler = createRequestHandler();
  }
  return cachedDefaultHandler(req, res);
}
rootHandler.createAppServer = createAppServer;
rootHandler.createRequestHandler = createRequestHandler;

module.exports = rootHandler;
