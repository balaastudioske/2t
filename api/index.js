'use strict';

const { createRequestHandler } = require('../server');

let handler = null;
let initError = null;

try {
  handler = createRequestHandler();
} catch (err) {
  initError = err;
  console.error('[Vercel Init Error]', err);
}

module.exports = async (req, res) => {
  if (initError) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Serverless initialization failed', detail: initError.message }));
    return;
  }
  try {
    await handler(req, res);
  } catch (err) {
    console.error('[Vercel Request Error]', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Internal server error' }));
    }
  }
};
