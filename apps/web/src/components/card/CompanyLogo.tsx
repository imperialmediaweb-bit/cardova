import type { CardBranding } from '../../api/public';
import { assetUrl } from '../../config/site';

/** Company logo on a branded card, on white so any logo stays readable on every theme. */
export default function CompanyLogo({ branding }: { branding: CardBranding | null | undefined }) {
  if (!branding?.logoUrl) return null;
  return (
    <div className="flex justify-center mb-6">
      <img
        src={assetUrl(branding.logoUrl)}
        alt={branding.name}
        className="max-h-12 max-w-[10rem] object-contain bg-white rounded-lg px-3 py-1.5"
      />
    </div>
  );
}
