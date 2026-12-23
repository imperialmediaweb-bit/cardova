import { Linkedin, Wifi, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { aiApi } from '../../../api/ai';
import type { CardData } from '../../../api/card';
import { getErrorMessage } from '../../../api/errors';
import { publicCardUrl } from '../../../config/site';
import Toggle from '../../ui/Toggle';
import EmailSignature from '../EmailSignature';
import CustomDomainField from './CustomDomainField';
import EditorSection from './EditorSection';
import type { SavedCardFields, UpdateField } from './types';
import WebhookFields from './WebhookFields';

interface IntegrationsSectionProps {
  form: CardData;
  updateField: UpdateField;
  /** Replaces several fields at once. */
  onApply: (form: CardData) => void;
  onSaved?: (saved: SavedCardFields) => void;
}

export default function IntegrationsSection({
  form,
  updateField,
  onApply,
  onSaved,
}: IntegrationsSectionProps) {
  const canManage = form.access?.manage !== false;
  const canEdit = form.access?.edit !== false;

  const handleNFCWrite = async () => {
    if (!window.NDEFReader) {
      toast.error('NFC not supported on this device/browser');
      return;
    }
    try {
      const ndef = new window.NDEFReader();
      // src=nfc lets Analytics count taps separately from direct visits.
      await ndef.write({
        records: [{ recordType: 'url', data: publicCardUrl(form.username, 'nfc') }],
      });
      toast.success('Card URL written to NFC tag!');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError')
        toast.error('NFC permission denied');
      else toast.error('Failed to write NFC tag. Hold your phone near the tag.');
    }
  };

  const handleLinkedInImport = async () => {
    const url = prompt('Paste your LinkedIn profile URL:');
    if (!url || !/linkedin\.com\/in\/[\w-]+/i.test(url)) {
      toast.error('Please enter a valid LinkedIn profile URL (e.g. linkedin.com/in/username)');
      return;
    }
    toast.loading('Importing from LinkedIn...', { id: 'linkedin' });
    try {
      const res = await aiApi.importLinkedIn({ linkedinUrl: url });
      const content = res.data.data.content;
      const updated = { ...form };
      if (content.displayName) updated.displayName = content.displayName;
      if (content.title) updated.title = content.title;
      if (content.company) updated.company = content.company;
      if (content.location) updated.location = content.location;
      if (content.bio) updated.bio = content.bio;
      onApply(updated);
      toast.success('LinkedIn profile imported!', { id: 'linkedin' });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Import failed'), { id: 'linkedin' });
    }
  };

  return (
    <EditorSection
      icon={Zap}
      title="Integrations"
      subtitle={canManage ? 'NFC, webhooks, lead form & more' : 'NFC, email signature & more'}
      defaultOpen={false}
    >
      {/* Lead Form Toggle */}
      {canEdit && (
        <div className="flex items-center justify-between py-2">
          <div>
            <p className="text-sm font-medium text-zinc-200">Lead Capture Form</p>
            <p className="text-[11px] text-zinc-500">Show a contact form on your public card</p>
          </div>
          <Toggle
            label="Lead Capture Form"
            checked={!!form.leadFormEnabled}
            onChange={(enabled) => updateField('leadFormEnabled', enabled)}
          />
        </div>
      )}

      {canManage && (
        <>
          <CustomDomainField
            form={form}
            updateField={updateField}
            onApply={onApply}
            onSaved={onSaved}
          />

          <WebhookFields form={form} updateField={updateField} />
        </>
      )}

      {/* NFC Write */}
      <button
        type="button"
        onClick={handleNFCWrite}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl text-sm font-medium text-zinc-300 transition-colors"
      >
        <Wifi className="w-4 h-4" />
        Write to NFC Tag
      </button>

      {/* LinkedIn Import */}
      {canEdit && (
        <button
          type="button"
          onClick={handleLinkedInImport}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#0077B5]/10 hover:bg-[#0077B5]/20 border border-[#0077B5]/30 rounded-xl text-sm font-medium text-[#0077B5] transition-colors"
        >
          <Linkedin className="w-4 h-4" />
          Import from LinkedIn
        </button>
      )}

      {/* Email Signature */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-zinc-300">Email Signature</label>
        <EmailSignature card={form} />
      </div>
    </EditorSection>
  );
}
