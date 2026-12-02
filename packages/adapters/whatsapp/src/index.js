import 'dotenv/config';
import express from 'express';
import cron from 'node-cron';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { initializeWhatsApp, activeQr, forceRelink } from './services/whatsapp.js';
import { initMatchPoller } from './services/matchPoller.js';
import { schedulePreMatchBulletins } from './services/scheduler.js';
import { log, logBuffer } from './utils/logger.js';
import { handleChatMessage, getLiveMatchesAPI, handleGetMessages } from './handlers/chat.js';
import { getVapidPublicKey, subscribeUser, unsubscribeUser, sendPushNotification } from './services/pushNotify.js';
import { getAllActiveSubscriptions, resetPersistedFollowState } from './utils/subscriptionStore.js';
import { loadGroupsFromRedis, pruneInactiveWebChats, pruneOldMatchStates, resetRuntimeState } from './utils/store.js';
import { requireBasicSecret, requireBearerSecret } from './utils/admin-auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

const app = express();
app.use(express.json());

// ─── Serve Next.js frontend ──────────────────────────────────────────────────
// The huginn-website (Next.js static export) lives in public/huginn/
// redirect:false prevents express.static from 301-redirecting /live-chat → /live-chat/
// which breaks client-side Next.js navigation and causes garbled content in browsers.
const frontendDir = join(__dirname, '..', 'public', 'huginn');
app.use(express.static(frontendDir, { redirect: false }));

// Explicitly serve both /page and /page/ for every Next.js route.
// This ensures direct URL visits and client-side navigations both work cleanly.
const serveNextPage = (page) => (_, res) =>
  res.sendFile(join(frontendDir, page, 'index.html'));

app.get('/features',    serveNextPage('features'));
app.get('/features/',   serveNextPage('features'));
app.get('/commands',    serveNextPage('commands'));
app.get('/commands/',   serveNextPage('commands'));
app.get('/live-chat',   serveNextPage('live-chat'));
app.get('/live-chat/',  serveNextPage('live-chat'));
app.get('/privacy',     serveNextPage('privacy'));
app.get('/privacy/',    serveNextPage('privacy'));
app.get('/terms',       serveNextPage('terms'));
app.get('/terms/',      serveNextPage('terms'));
// Root fallback
app.get('/', (_, res) => res.sendFile(join(frontendDir, 'index.html')));


// ─── Web Chat API ─────────────────────────────────────────────────────────────
app.post('/api/chat', handleChatMessage);
app.get('/api/chat', handleGetMessages);
app.get('/api/live', getLiveMatchesAPI);

// Evict inactive web chat sessions (older than 24 hours) every hour
setInterval(() => {
  try {
    const pruned = pruneInactiveWebChats(24 * 60 * 60 * 1000);
    if (pruned > 0) {
      log.info(`Pruned ${pruned} inactive web chat sessions from memory.`);
    }
    const prunedMatches = pruneOldMatchStates(24 * 60 * 60 * 1000);
    if (prunedMatches > 0) {
      log.info(`Pruned ${prunedMatches} old match states from memory.`);
    }
  } catch (err) {
    log.error('Error running web chat pruning job:', err.message);
  }
}, 3600000);





// ─── WhatsApp QR Scan Page ─────────────────────────────────────────────────────
// Exposes the active QR code as a clean visual image. Visit /qr on your browser.
app.get('/qr', (req, res) => {
  if (!requireBearerSecret(req, res, 'ADMIN_SECRET')) return;

  res.send(`
    <html>
      <head>
        <title>Huginn WhatsApp Admin QR</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          body { background: #080810; color: #f0f0f8; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; text-align: center; padding: 20px; box-sizing: border-box; }
          .card { background: #131320; border: 1px solid rgba(255,255,255,0.07); padding: 32px; border-radius: 16px; max-width: 420px; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 16px; }
          h1 { margin: 0; font-size: 1.4rem; }
          p { color: #9090b0; font-size: 0.9rem; line-height: 1.5; margin: 0; }
          input { width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.15); background: #080810; color: #f0f0f8; box-sizing: border-box; }
          button { padding: 10px 16px; border-radius: 8px; border: 0; background: #00e676; color: #080810; font-weight: 600; cursor: pointer; }
          .qr-container { background: white; padding: 16px; border-radius: 12px; display: none; }
          .status { color: #00e676; font-size: 0.85rem; min-height: 20px; }
        </style>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
      </head>
      <body>
        <div class="card">
          <h1>Huginn WhatsApp Admin</h1>
          <p>Enter ADMIN_SECRET to view connection status or scan a new QR code.</p>
          <input id="secret" type="password" placeholder="ADMIN_SECRET" autocomplete="off" />
          <button id="connectBtn" type="button">Load QR Status</button>
          <div id="qrcode" class="qr-container"></div>
          <div id="status" class="status"></div>
        </div>
        <script>
          let adminSecret = '';
          let lastQrText = '';
          let timer = null;
          const statusEl = document.getElementById('status');
          const qrBox = document.getElementById('qrcode');

          function renderQR(text) {
            qrBox.innerHTML = '';
            qrBox.style.display = 'inline-block';
            new QRCode(qrBox, { text, width: 240, height: 240, colorDark: '#000000', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.L });
          }

          async function poll() {
            if (!adminSecret) return;
            const headers = { Authorization: 'Bearer ' + adminSecret };
            const r = await fetch('/api/qr-status', { headers });
            if (!r.ok) {
              statusEl.textContent = 'Unauthorized or unavailable (' + r.status + ')';
              return;
            }
            const d = await r.json();
            if (!d.needsScan) {
              qrBox.style.display = 'none';
              statusEl.textContent = 'Connected. Huginn is online.';
              return;
            }
            const qrRes = await fetch('/api/qr-data', { headers });
            const qrData = await qrRes.json();
            if (qrData.qr && qrData.qr !== lastQrText) {
              lastQrText = qrData.qr;
              renderQR(lastQrText);
              statusEl.textContent = 'QR ready. Scan with WhatsApp Linked Devices.';
            }
          }

          document.getElementById('connectBtn').addEventListener('click', () => {
            adminSecret = document.getElementById('secret').value.trim();
            if (!adminSecret) return;
            poll();
            if (timer) clearInterval(timer);
            timer = setInterval(poll, 5000);
          });
        </script>
      </body>
    </html>
  `);
});

// ─── QR status for polling ────────────────────────────────────────────────────
app.get('/api/qr-status', (req, res) => {
  if (!requireBearerSecret(req, res, 'ADMIN_SECRET')) return;

  res.json({ needsScan: !!activeQr });
});

// Returns raw QR string for in-place canvas updates
app.get('/api/qr-data', (req, res) => {
  if (!requireBearerSecret(req, res, 'ADMIN_SECRET')) return;

  res.json({ qr: activeQr || null });
});

// ─── WhatsApp join redirect ────────────────────────────────────────────────────
// The bot number never appears in any frontend file. Buttons on the site hit
// this endpoint; the server resolves the number from the environment and issues
// a 302 to wa.me. Even if someone inspects the page source they see /api/join.
app.get('/api/join', (_, res) => {
  const number = (process.env.WA_NUMBER || '2349026755711').replace(/\D/g, '');
  if (!number) return res.status(503).send('WhatsApp number not configured.');
  const text = encodeURIComponent('Hi Huginn. Eyes on the World Cup?');
  res.redirect(302, `https://wa.me/${number}?text=${text}`);
});

// ─── PWA Push Notifications ───────────────────────────────────────────────────
app.get('/api/push/key', (_, res) => {
  res.json({ key: getVapidPublicKey() });
});

app.post('/api/push/subscribe', async (req, res) => {
  const secret = process.env.PUSH_SEND_SECRET;
  if (secret) {
    const auth = req.headers.authorization || '';
    if (auth !== `Bearer ${secret}`) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  const { sessionId, subscription } = req.body;
  if (!sessionId || !subscription || !subscription.endpoint) {
    return res.status(400).json({ error: 'Invalid subscription object or sessionId.' });
  }
  try {
    await subscribeUser(sessionId, subscription);
    res.status(201).json({ status: 'subscribed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/push/unsubscribe', async (req, res) => {
  const { sessionId } = req.body;
  if (!sessionId) {
    return res.status(400).json({ error: 'sessionId is required.' });
  }
  try {
    await unsubscribeUser(sessionId);
    res.json({ status: 'unsubscribed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/push/test', async (req, res) => {
  if (!requireBearerSecret(req, res, 'PUSH_SEND_SECRET')) return;

  try {
    const subs = await getAllActiveSubscriptions();
    await sendPushNotification('Goal!', 'MatchPulse Test: Goal alert!', '/', subs);
    res.json({ status: 'sent', count: subs.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// ─── Force relink: wipe session and show a fresh QR ───────────────────────────
// Hit POST /api/relink to clear stale credentials and trigger a new QR scan.
// Useful when the bot is "connected" but silently not receiving messages.
app.post('/api/relink', async (req, res) => {
  if (!requireBearerSecret(req, res, 'ADMIN_SECRET')) return;

  try {
    log.warn('/api/relink called - wiping session and forcing fresh QR...');
    await forceRelink();
    res.json({ status: 'ok', message: 'Session wiped. Scan the new QR at /qr within 60 seconds.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Debug logs endpoint ──────────────────────────────────────────────────────
app.get('/api/logs', (req, res) => {
  if (!requireBearerSecret(req, res, 'ADMIN_SECRET')) return;

  res.type('text/plain').send(logBuffer.join('\n'));
});

// ─── Reset stale follow state for all users ──────────────────────────────────
app.post('/api/reset-follow-state', async (req, res) => {
  if (!requireBearerSecret(req, res, 'RESET_SECRET')) return;

  try {
    const persisted = await resetPersistedFollowState();
    const runtime = resetRuntimeState();
    return res.json({ ok: true, persisted, runtime });
  } catch (err) {
    log.error('Reset follow state failed:', err.message);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── Cron: Check for pre-match bulletins every minute ─────────────────────────
// Sends a pre-match briefing 30 mins before each followed match
cron.schedule('* * * * *', async () => {
  try {
    await schedulePreMatchBulletins();
  } catch (err) {
    log.error('Scheduler error:', err.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  log.info(`WC Companion Bot running on port ${PORT}`);
  log.info(`Web interface: http://localhost:${PORT}`);
  
  // Hydrate followed matches / group styles from Upstash Redis
  await loadGroupsFromRedis();
  
  await initMatchPoller();

  initializeWhatsApp();
});
