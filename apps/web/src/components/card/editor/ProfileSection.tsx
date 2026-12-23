import { User } from 'lucide-react';
import type { CardData } from '../../../api/card';
import { PUBLIC_HOST } from '../../../config/site';
import Input from '../../ui/Input';
import AvatarUpload from '../AvatarUpload';
import BioField from './BioField';
import EditorSection from './EditorSection';
import type { UpdateField } from './types';

interface ProfileSectionProps {
  form: CardData;
  updateField: UpdateField;
  onAvatarUploaded: (url: string) => void;
  onGenerateBio: () => void;
}

export default function ProfileSection({
  form,
  updateField,
  onAvatarUploaded,
  onGenerateBio,
}: ProfileSectionProps) {
  // Employees keep the address and the company name their company chose.
  const addressLocked = form.access?.manage === false;
  const companyName = form.companyWorkspace?.applyBranding ? form.companyWorkspace.name : null;
  const isBusiness = form.cardType === 'business';

  return (
    <EditorSection
      icon={User}
      title="Profile"
      subtitle="Avatar, name, and details"
      defaultOpen={true}
    >
      <AvatarUpload cardId={form.id} avatarUrl={form.avatarUrl} onUpload={onAvatarUploaded} />
      <Input
        label="Username"
        value={form.username}
        disabled={addressLocked}
        onChange={(e) => updateField('username', e.target.value.toLowerCase())}
        helperText={`${PUBLIC_HOST}/${form.username}`}
      />
      <Input
        label="Display Name"
        value={form.displayName}
        onChange={(e) => updateField('displayName', e.target.value)}
      />
      <Input
        label={isBusiness ? 'Role / Position' : 'Title'}
        value={form.title}
        onChange={(e) => updateField('title', e.target.value)}
        placeholder={isBusiness ? 'e.g. Owner & CEO' : 'e.g. Senior Product Designer'}
      />
      <Input
        label={isBusiness ? 'Business Name' : 'Company'}
        value={companyName ?? form.company}
        disabled={!!companyName}
        onChange={(e) => updateField('company', e.target.value)}
        placeholder={isBusiness ? 'e.g. Luminous Digital Agency' : 'e.g. Stripe'}
      />
      <Input
        label="Location"
        value={form.location}
        onChange={(e) => updateField('location', e.target.value)}
        placeholder="e.g. San Francisco, CA"
      />
      <BioField
        value={form.bio}
        isBusiness={isBusiness}
        onChange={(bio) => updateField('bio', bio)}
        onGenerate={onGenerateBio}
      />
    </EditorSection>
  );
}
