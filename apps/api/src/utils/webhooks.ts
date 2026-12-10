import { isPublicHttpsUrl } from './outboundUrl';

export type WebhookEvent = 'view.created' | 'lead.created' | 'card.updated';

interface WebhookTarget {
  webhookUrl: string | null;
  webhookEvents: unknown;
}

async function postWebhook(url: string, event: WebhookEvent, data: unknown): Promise<void> {
  if (!(await isPublicHttpsUrl(url))) {
    console.warn(`Webhook skipped for ${event}: URL does not resolve to a public HTTPS host`);
    return;
  }
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Cardova-Event': event },
    body: JSON.stringify({ event, data, timestamp: new Date().toISOString() }),
    redirect: 'manual',
    signal: AbortSignal.timeout(5000),
  });
}

/**
 * Sends the event to the card's webhook when the owner subscribed to it.
 * Fire and forget: delivery problems are logged and never reach the caller.
 */
export function dispatchCardWebhook(card: WebhookTarget, event: WebhookEvent, data: unknown): void {
  if (!card.webhookUrl) return;
  const events = Array.isArray(card.webhookEvents) ? (card.webhookEvents as string[]) : [];
  if (!events.includes(event)) return;

  postWebhook(card.webhookUrl, event, data).catch((err: Error) => {
    console.error(`Webhook delivery failed for ${event}:`, err.message);
  });
}
