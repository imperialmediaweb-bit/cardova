import { useState, useEffect } from 'react';
import { Globe, Palette, Save, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { CardData, cardApi } from '../../api/card';
import { getErrorMessage } from '../../api/errors';
import Button from '../ui/Button';
import Toggle from '../ui/Toggle';
import AIBioModal from './AIBioModal';
import AIBusinessModal from './AIBusinessModal';
import type { BusinessContent } from './ai/businessContent';
import BusinessSections from './editor/BusinessSections';
import CardTypeSelector from './editor/CardTypeSelector';
import EditorSection from './editor/EditorSection';
import IntegrationsSection from './editor/IntegrationsSection';
import ProfileSection from './editor/ProfileSection';
import type { SavedCardFields, UpdateField } from './editor/types';
import SocialLinksEditor from './SocialLinksEditor';
import ThemePicker from './ThemePicker';

interface CardEditorProps {
  card: CardData;
  onChange: (card: CardData) => void;
  /** Fired with the fields the server has actually persisted (save, avatar upload). */
  onSaved?: (saved: SavedCardFields) => void;
}

export default function CardEditor({ card, onChange, onSaved }: CardEditorProps) {
  const [saving, setSaving] = useState(false);
  const [showAIModal, setShowAIModal] = useState(false);
  const [showAIBusinessModal, setShowAIBusinessModal] = useState(false);
  const [form, setForm] = useState(card);

  useEffect(() => {
    setForm(card);
  }, [card]);

  const applyForm = (updated: CardData) => {
    setForm(updated);
    onChange(updated);
  };

  const access = card.access ?? { manage: true, edit: true, design: true, publish: true };
  const company = card.companyWorkspace;

  const updateField: UpdateField = (key, value) => applyForm({ ...form, [key]: value });

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await cardApi.updateCard(form.id, {
        username: form.username,
        displayName: form.displayName,
        title: form.title,
        company: form.company,
        location: form.location,
        bio: form.bio,
        theme: form.theme,
        isPublished: form.isPublished,
        socialLinks: form.socialLinks,
        cardType: form.cardType,
        services: form.services,
        customLinks: form.customLinks,
        businessHours: form.businessHours,
        gallery: form.gallery,
        webhookUrl: form.webhookUrl,
        webhookEvents: form.webhookEvents,
        leadFormEnabled: form.leadFormEnabled,
        customDomain: form.customDomain,
      });
      onChange(res.data.data);
      onSaved?.(res.data.data);
      toast.success('Card saved!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save card'));
    } finally {
      setSaving(false);
    }
  };
  const handleAvatarUploaded = (avatarUrl: string) => {
    updateField('avatarUrl', avatarUrl);
    // The upload is persisted immediately, so keep the cached card list in sync.
    onSaved?.({ id: form.id, avatarUrl });
  };

  const handleAIBusinessGenerated = (content: BusinessContent) => {
    const updated = { ...form };
    if (content.bio) updated.bio = content.bio;
    if (content.services) updated.services = content.services;
    if (content.customLinks) updated.customLinks = content.customLinks;
    if (content.businessHours) updated.businessHours = content.businessHours;
    applyForm(updated);
  };

  const isBusiness = form.cardType === 'business';

  return (
    <div className="space-y-4">
      {company && (
        <p className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-400">
          This card belongs to {company.name}.
          {!access.edit && ' You can view and share it. Ask your company to change its details.'}
        </p>
      )}
      <fieldset disabled={!access.edit} className="space-y-4 min-w-0 disabled:opacity-60">
        <CardTypeSelector
          value={form.cardType}
          onChange={(cardType) => updateField('cardType', cardType)}
        />

        {/* AI Business Setup */}
        {isBusiness && (
          <button
            type="button"
            onClick={() => setShowAIBusinessModal(true)}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-brass-500/10 to-brass-500/[0.03] border border-brass-500/30 rounded-xl text-sm font-medium text-brass-200 hover:from-brass-500/20 hover:to-brass-500/[0.06] transition-all"
          >
            <Zap className="w-4 h-4" />
            AI Business Setup — Generate everything
          </button>
        )}

        <ProfileSection
          form={form}
          updateField={updateField}
          onAvatarUploaded={handleAvatarUploaded}
          onGenerateBio={() => setShowAIModal(true)}
        />

        {isBusiness && (
          <BusinessSections
            form={form}
            updateField={updateField}
            onAIGenerate={() => setShowAIBusinessModal(true)}
          />
        )}

        {/* Social Links */}
        <EditorSection
          icon={Globe}
          title="Social Links"
          subtitle="Connect your accounts"
          defaultOpen={false}
        >
          <SocialLinksEditor
            value={form.socialLinks || {}}
            onChange={(links) => updateField('socialLinks', links)}
          />
        </EditorSection>
      </fieldset>

      {/* Theme, unless the company sets one for every card */}
      {access.design && company?.cardTheme && (
        <p className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-400">
          {company.name} sets the theme for all its cards ({company.cardTheme}), so it cannot be
          changed here.
        </p>
      )}
      {access.design && !company?.cardTheme && (
        <EditorSection icon={Palette} title="Theme" subtitle={form.theme} defaultOpen={false}>
          <ThemePicker value={form.theme} onChange={(theme) => updateField('theme', theme)} />
        </EditorSection>
      )}

      <IntegrationsSection
        form={form}
        updateField={updateField}
        onApply={applyForm}
        onSaved={onSaved}
      />

      {/* Published Toggle */}
      {access.publish && (
        <div className="flex items-center justify-between py-3 px-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
          <div>
            <p className="text-sm font-medium text-zinc-200">Published</p>
            <p className="text-[11px] text-zinc-500">
              Your card is {form.isPublished ? 'visible' : 'hidden'}
            </p>
          </div>
          <Toggle
            checked={form.isPublished}
            onChange={(published) => updateField('isPublished', published)}
          />
        </div>
      )}

      {/* Save Button - Sticky */}
      {(access.edit || access.design || access.publish) && (
        <div className="sticky bottom-4 z-10">
          <Button
            onClick={handleSave}
            isLoading={saving}
            disabled={saving}
            className="w-full shadow-xl shadow-brass-500/10"
          >
            <Save className="w-4 h-4 mr-2" />
            Save Card
          </Button>
        </div>
      )}

      {/* AI Modals */}
      <AIBioModal
        isOpen={showAIModal}
        onClose={() => setShowAIModal(false)}
        onGenerated={(bio) => updateField('bio', bio)}
        defaultTitle={form.title}
        defaultCompany={form.company}
      />

      <AIBusinessModal
        isOpen={showAIBusinessModal}
        onClose={() => setShowAIBusinessModal(false)}
        onGenerated={handleAIBusinessGenerated}
        defaultCompany={form.company}
        defaultLocation={form.location}
      />
    </div>
  );
}
