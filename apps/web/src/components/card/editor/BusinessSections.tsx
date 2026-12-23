import { Clock, Image, Link2, Users } from 'lucide-react';
import type { CardData } from '../../../api/card';
import BusinessHoursEditor from '../BusinessHoursEditor';
import CustomLinksEditor from '../CustomLinksEditor';
import GalleryEditor from '../GalleryEditor';
import ServicesEditor from '../ServicesEditor';
import EditorSection from './EditorSection';
import type { UpdateField } from './types';

interface BusinessSectionsProps {
  form: CardData;
  updateField: UpdateField;
  onAIGenerate: () => void;
}

/** Sections that only business cards have. */
export default function BusinessSections({
  form,
  updateField,
  onAIGenerate,
}: BusinessSectionsProps) {
  return (
    <>
      <EditorSection
        icon={Users}
        title="Services"
        subtitle={`${(form.services || []).length} services`}
      >
        <ServicesEditor
          value={form.services || []}
          onChange={(services) => updateField('services', services)}
          onAIGenerate={onAIGenerate}
        />
      </EditorSection>

      <EditorSection
        icon={Link2}
        title="Custom Links"
        subtitle={`${(form.customLinks || []).length} links`}
      >
        <CustomLinksEditor
          value={form.customLinks || []}
          onChange={(links) => updateField('customLinks', links)}
        />
      </EditorSection>

      <EditorSection
        icon={Clock}
        title="Business Hours"
        subtitle="Opening times"
        defaultOpen={false}
      >
        <BusinessHoursEditor
          value={form.businessHours || []}
          onChange={(hours) => updateField('businessHours', hours)}
        />
      </EditorSection>

      <EditorSection
        icon={Image}
        title="Gallery"
        subtitle={`${(form.gallery || []).length} images`}
        defaultOpen={false}
      >
        <GalleryEditor
          cardId={form.id}
          value={form.gallery || []}
          onChange={(gallery) => updateField('gallery', gallery)}
        />
      </EditorSection>
    </>
  );
}
