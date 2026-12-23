import { Webhook } from 'lucide-react';
import type { CardData } from '../../../api/card';
import type { UpdateField } from './types';

const WEBHOOK_EVENTS = ['view.created', 'lead.created', 'card.updated'];

interface WebhookFieldsProps {
  form: CardData;
  updateField: UpdateField;
}

/** Address that receives card events, and which events to send. */
export default function WebhookFields({ form, updateField }: WebhookFieldsProps) {
  return (
    <>
      <div className="space-y-1.5">
        <label className="block text-sm font-medium text-zinc-300">Webhook URL</label>
        <div className="flex items-center gap-2">
          <Webhook className="w-4 h-4 text-zinc-500 flex-shrink-0" />
          <input
            type="url"
            value={form.webhookUrl || ''}
            onChange={(e) => updateField('webhookUrl', e.target.value || null)}
            placeholder="https://your-server.com/webhook"
            className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-brass-500 focus:border-transparent transition-colors text-sm"
          />
        </div>
      </div>

      {form.webhookUrl && (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-zinc-300">Webhook Events</label>
          {WEBHOOK_EVENTS.map((event) => (
            <label
              key={event}
              className="flex items-center gap-2 text-sm text-zinc-400 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={(form.webhookEvents || []).includes(event)}
                onChange={(e) => {
                  const events = form.webhookEvents || [];
                  if (e.target.checked) {
                    updateField('webhookEvents', [...events, event]);
                  } else {
                    updateField(
                      'webhookEvents',
                      events.filter((ev) => ev !== event),
                    );
                  }
                }}
                className="rounded border-zinc-600 bg-zinc-800 text-brass-500 focus:ring-brass-500"
              />
              {event}
            </label>
          ))}
        </div>
      )}
    </>
  );
}
