import { useState } from 'react';
import toast from 'react-hot-toast';
import { leadsApi } from '../../api/leads';
import { useInertUntilReady } from '../../hooks/useInertUntilReady';
import { brandButton } from '../../lib/company';
import type { PublicCardTheme } from './themes';

const EMPTY_LEAD = { name: '', email: '', phone: '', message: '' };

const FIELD_CLASS = 'w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-1';

interface LeadFormProps {
  username: string;
  theme: PublicCardTheme;
  /** Company color for the button, if any. */
  color?: string | null;
}

/** Contact form visitors use to leave their details with the card owner. */
export default function LeadForm({ username, theme: t, color }: LeadFormProps) {
  const [lead, setLead] = useState(EMPTY_LEAD);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const untilReady = useInertUntilReady();

  const setField =
    (field: keyof typeof EMPTY_LEAD) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setLead({ ...lead, [field]: e.target.value });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await leadsApi.submitLead(username, lead);
      setSent(true);
      toast.success('Message sent!');
    } catch {
      toast.error('Failed to send. Try again.');
    } finally {
      setSending(false);
    }
  };

  const handleReset = () => {
    setSent(false);
    setLead(EMPTY_LEAD);
  };

  if (sent) {
    return (
      <div className={`mt-6 rounded-xl p-5 text-center ${t.sectionBg} border ${t.sectionBorder}`}>
        <p className={`text-sm ${t.sectionTitle}`}>Thanks! Message sent successfully.</p>
        <button onClick={handleReset} className={`mt-3 text-xs underline ${t.sectionTitle}`}>
          Send another message
        </button>
      </div>
    );
  }

  return (
    <div className={`mt-6 rounded-xl p-5 ${t.sectionBg} border ${t.sectionBorder}`}>
      <h3 className={`text-sm font-semibold mb-3 ${t.sectionTitle}`}>Get in Touch</h3>
      <form onSubmit={handleSubmit} className="space-y-2" {...untilReady}>
        <input
          value={lead.name}
          onChange={setField('name')}
          placeholder="Your name"
          aria-label="Your name"
          required
          className={`${FIELD_CLASS} ${t.field}`}
        />
        <input
          value={lead.email}
          onChange={setField('email')}
          type="email"
          placeholder="Your email"
          aria-label="Your email"
          required
          className={`${FIELD_CLASS} ${t.field}`}
        />
        <input
          value={lead.phone}
          onChange={setField('phone')}
          type="tel"
          placeholder="Phone (optional)"
          aria-label="Phone (optional)"
          className={`${FIELD_CLASS} ${t.field}`}
        />
        <textarea
          value={lead.message}
          onChange={setField('message')}
          placeholder="Message (optional)"
          aria-label="Message (optional)"
          rows={2}
          className={`${FIELD_CLASS} ${t.field} resize-none`}
        />
        <button
          type="submit"
          disabled={sending}
          className={`w-full py-2.5 rounded-lg text-sm font-medium transition-colors ${t.contactBtn} disabled:opacity-50`}
          style={brandButton(color)}
        >
          {sending ? 'Sending...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
}
