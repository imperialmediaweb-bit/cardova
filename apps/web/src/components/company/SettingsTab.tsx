import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { CardTheme } from '../../api/card';
import { companyApi, type Company } from '../../api/company';
import { assetUrl } from '../../config/site';
import { useCompanyAction } from '../../hooks/useCompany';
import CardPreview from '../card/CardPreview';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Toggle from '../ui/Toggle';
import Section from './Section';

const THEMES: { id: CardTheme; label: string; premium?: boolean }[] = [
  { id: 'minimal', label: 'Minimal' },
  { id: 'bold', label: 'Bold' },
  { id: 'glass', label: 'Glass' },
  { id: 'neon', label: 'Neon', premium: true },
  { id: 'sunset', label: 'Sunset', premium: true },
  { id: 'ocean', label: 'Ocean', premium: true },
];

/** Company details and the look shared by every company card, with a live preview. */
export default function SettingsTab({ company }: { company: Company }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    name: company.name,
    website: company.website,
    primaryColor: company.primaryColor,
    cardTheme: company.cardTheme,
    applyBranding: company.applyBranding,
  });
  const save = useCompanyAction({ run: companyApi.update, success: 'Company saved' });
  const upload = useCompanyAction({ run: companyApi.uploadLogo, success: 'Logo updated' });
  const removeLogo = useCompanyAction({ run: companyApi.removeLogo, success: 'Logo removed' });

  return (
    <div className="grid lg:grid-cols-5 gap-6 items-start">
      <div className="lg:col-span-3">
        <Section title="Company and branding" hint="Shown on every company card">
          <div className="flex items-center gap-4 mb-5">
            <div className="w-28 h-16 flex items-center justify-center bg-white rounded-lg overflow-hidden p-2">
              {company.logoUrl ? (
                <img
                  src={assetUrl(company.logoUrl)}
                  alt={`${company.name} logo`}
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <span className="text-xs text-zinc-500">No logo</span>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="Company logo"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.mutate(file);
                e.target.value = '';
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => fileRef.current?.click()}
                isLoading={upload.isPending}
              >
                <ImagePlus className="w-4 h-4 mr-2" />
                Upload logo
              </Button>
              {company.logoUrl && (
                <Button size="sm" variant="ghost" onClick={() => removeLogo.mutate()}>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Remove
                </Button>
              )}
              <p className="w-full text-xs text-zinc-500">PNG, JPG or WebP, up to 5 MB</p>
            </div>
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(form);
            }}
          >
            <Input
              label="Company name"
              required
              maxLength={100}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              label="Website"
              type="url"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="https://company.com"
            />
            <div>
              <span className="block text-sm font-medium text-zinc-300 mb-1.5">Company color</span>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  aria-label="Company color"
                  value={form.primaryColor ?? '#c1953c'}
                  onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                  className="w-12 h-10 bg-transparent cursor-pointer"
                />
                <span className="text-sm text-zinc-400">
                  {form.primaryColor ?? "Each theme's own color"}
                </span>
                {form.primaryColor && (
                  <button
                    type="button"
                    className="text-xs text-zinc-500 underline"
                    onClick={() => setForm({ ...form, primaryColor: null })}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <Select
              label="Card theme"
              value={form.cardTheme ?? ''}
              onChange={(e) =>
                setForm({ ...form, cardTheme: (e.target.value || null) as CardTheme | null })
              }
            >
              <option value="">Each card chooses its own</option>
              {THEMES.filter((t) => !t.premium || company.features.premiumThemes).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label} on every card
                </option>
              ))}
            </Select>
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-zinc-300">Show logo, color and company name on cards</p>
              <Toggle
                label="Show branding on cards"
                checked={form.applyBranding}
                onChange={(applyBranding) => setForm({ ...form, applyBranding })}
              />
            </div>
            <Button type="submit" className="w-full" isLoading={save.isPending}>
              Save company
            </Button>
          </form>
        </Section>
      </div>

      <div className="lg:col-span-2">
        <p className="text-sm font-medium text-zinc-400 mb-3">Preview</p>
        <CardPreview
          displayName="Alex Morgan"
          title="Sales Manager"
          company={form.name}
          bio="This is how your employees' cards look."
          theme={form.cardTheme ?? 'minimal'}
          socialLinks={{ email: 'alex@company.com' }}
          showBadge={false}
          branding={
            form.applyBranding
              ? { name: form.name, logoUrl: company.logoUrl, color: form.primaryColor }
              : null
          }
        />
      </div>
    </div>
  );
}
