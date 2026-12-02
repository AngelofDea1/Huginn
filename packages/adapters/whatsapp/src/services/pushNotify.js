import webpush from 'web-push';
import { log } from '../utils/logger.js';
import { saveSubscription, removeSubscription, deleteSubscriptionByEndpoint } from '../utils/subscriptionStore.js';

let vapidConfigured = false;

function ensureVapidConfigured() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    throw new Error('VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be configured to use web push');
  }

  if (!vapidConfigured) {
    webpush.setVapidDetails(
      process.env.VAPID_EMAIL || 'mailto:support@huginn-sports.com',
      publicKey,
      privateKey
    );
    vapidConfigured = true;
  }

  return publicKey;
}

export function getVapidPublicKey() {
  return ensureVapidConfigured();
}

export async function subscribeUser(sessionId, subscription) {
  await saveSubscription(sessionId, subscription);
  log.info(`PWA Push Subscription registered/updated for session: ${sessionId}`);
}

export async function unsubscribeUser(sessionId) {
  await removeSubscription(sessionId);
  log.info(`PWA Push Subscription removed for session: ${sessionId}`);
}

/**
 * Send push notification to specific active subscriptions
 */
export async function sendPushNotification(title, body, url = '/', targetSubscriptions = []) {
  if (targetSubscriptions.length === 0) return;
  ensureVapidConfigured();

  log.info(`Broadcasting push notification to ${targetSubscriptions.length} clients: ${title}`);
  
  const payload = JSON.stringify({ title, body, url });
  const promises = [];

  for (const sub of targetSubscriptions) {
    promises.push(
      webpush.sendNotification(sub, payload)
        .catch(async (err) => {
          // If subscription has expired or is invalid, remove it immediately from Redis
          if (err.statusCode === 410 || err.statusCode === 404) {
            log.info(`Removing expired push subscription for endpoint: ${sub.endpoint}`);
            try {
              await deleteSubscriptionByEndpoint(sub.endpoint);
            } catch (dbErr) {
              log.error('Failed to remove expired subscription from database:', dbErr.message);
            }
          } else {
            log.error('Push notification delivery failed:', err.message);
          }
        })
    );
  }

  await Promise.all(promises);
}
