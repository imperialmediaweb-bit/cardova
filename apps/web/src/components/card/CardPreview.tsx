import { Clock, ExternalLink, Mail, MapPin } from 'lucide-react';
import type {
  BusinessHour,
  CardTheme,
  CardType,
  CustomLink,
  GalleryItem,
  ServiceItem,
  SocialLinks,
} from '../../api/card';
import type { CardBranding } from '../../api/public';
import { assetUrl } from '../../config/site';
import { brandButton } from '../../lib/company';
import CompanyLogo from './CompanyLogo';
import { externalUrl, getActiveSocials, getLinkIcon, getServiceIcon } from './cardDisplay';
import { PREVIEW_BACKDROPS, PREVIEW_THEMES } from './previewThemes';

interface CardPreviewProps {
  displayName: string;
  title?: string;
  company?: string;
  location?: string;
  bio?: string;
  avatarUrl?: string | null;
  theme: CardTheme;
  socialLinks?: SocialLinks;
  showBadge?: boolean;
  cardType?: CardType;
  services?: ServiceItem[];
  customLinks?: CustomLink[];
  businessHours?: BusinessHour[];
  gallery?: GalleryItem[];
  branding?: CardBranding | null;
}

export default function CardPreview({
  displayName,
  title,
  company,
  location,
  bio,
  avatarUrl,
  theme,
  socialLinks = {},
  showBadge = true,
  cardType = 'personal',
  services = [],
  customLinks = [],
  businessHours = [],
  gallery = [],
  branding,
}: CardPreviewProps) {
  const imgSrc = avatarUrl ? assetUrl(avatarUrl) : null;
  const activeSocials = getActiveSocials(socialLinks);

  const isBusiness = cardType === 'business';
  const activeServices = services.filter((s) => s.name);
  const activeLinks = customLinks.filter((l) => l.title && l.url);
  const activeHours = businessHours.filter((h) => h.day);
  const activeGallery = gallery.filter((g) => g.url);

  const t = PREVIEW_THEMES[theme] || PREVIEW_THEMES.minimal;
  const wrapperClass = PREVIEW_BACKDROPS[theme];

  return (
    <div className={wrapperClass ? `p-6 rounded-3xl ${wrapperClass}` : ''}>
      <div className={`rounded-2xl p-8 max-w-sm mx-auto ${t.card}`}>
        <CompanyLogo branding={branding} />

        {/* Avatar */}
        <div className="flex flex-col items-center text-center">
          <div className="w-24 h-24 rounded-full overflow-hidden bg-zinc-200 mb-4 ring-4 ring-white/10">
            {imgSrc ? (
              <img src={imgSrc} alt={displayName} className="w-full h-full object-cover" />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center bg-brass-400 text-zinc-950 text-2xl font-bold"
                style={brandButton(branding?.color)}
              >
                {displayName?.charAt(0)?.toUpperCase() || '?'}
              </div>
            )}
          </div>

          {/* Name & Title */}
          <h2 className={`text-xl font-bold ${t.name}`}>{displayName || 'Your Name'}</h2>
          {(title || company) && (
            <p className={`text-sm mt-1 ${t.subtitle}`}>
              {title}
              {title && company && ' at '}
              {company}
            </p>
          )}
          {location && (
            <p className={`text-xs mt-1 flex items-center gap-1 ${t.subtitle}`}>
              <MapPin className="w-3 h-3" />
              {location}
            </p>
          )}

          {/* Bio */}
          {bio && <p className={`text-sm mt-4 leading-relaxed ${t.bio}`}>{bio}</p>}

          {/* Social Icons */}
          {activeSocials.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 mt-6">
              {activeSocials.map(({ key, icon: Icon, label, href, target }) => (
                <a
                  key={key}
                  href={href}
                  target={target}
                  rel="noopener noreferrer"
                  title={label}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${t.iconBg}`}
                >
                  <Icon className="w-4 h-4" />
                </a>
              ))}
            </div>
          )}

          {/* Contact Button */}
          {(socialLinks.email || socialLinks.phone) && (
            <a
              href={socialLinks.email ? `mailto:${socialLinks.email}` : `tel:${socialLinks.phone}`}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-brass-400 hover:bg-brass-300 text-zinc-950 rounded-lg font-medium text-sm transition-colors"
              style={brandButton(branding?.color)}
            >
              <Mail className="w-4 h-4" />
              Contact
            </a>
          )}
        </div>

        {/* Business Sections */}
        {isBusiness && (
          <div className="mt-6 space-y-4">
            {/* Services */}
            {activeServices.length > 0 && (
              <div className={`rounded-xl p-4 ${t.sectionBg} border ${t.sectionBorder}`}>
                <h3 className={`text-sm font-semibold mb-3 ${t.sectionTitle}`}>Services</h3>
                <div className="space-y-2.5">
                  {activeServices.map((service) => {
                    const IconComp = getServiceIcon(service.icon);
                    return (
                      <div key={service.id} className="flex items-start gap-2.5">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${t.iconBg}`}
                        >
                          <IconComp className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className={`text-xs font-medium ${t.name}`}>{service.name}</p>
                            {service.price && (
                              <span className={`text-xs flex-shrink-0 ${t.subtitle}`}>
                                {service.price}
                              </span>
                            )}
                          </div>
                          {service.description && (
                            <p className={`text-xs mt-0.5 ${t.bio}`}>{service.description}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Custom Links */}
            {activeLinks.length > 0 && (
              <div className="space-y-2">
                {activeLinks.map((link) => {
                  const IconComp = getLinkIcon(link.icon);
                  return (
                    <a
                      key={link.id}
                      href={externalUrl(link.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${t.linkBtn}`}
                    >
                      <IconComp className="w-4 h-4 flex-shrink-0" />
                      <span className="text-sm font-medium flex-1">{link.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-50" />
                    </a>
                  );
                })}
              </div>
            )}

            {/* Gallery */}
            {activeGallery.length > 0 && (
              <div className={`rounded-xl p-4 ${t.sectionBg} border ${t.sectionBorder}`}>
                <h3 className={`text-sm font-semibold mb-3 ${t.sectionTitle}`}>Gallery</h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {activeGallery.slice(0, 6).map((item) => (
                    <div key={item.id} className="aspect-square rounded-lg overflow-hidden">
                      <img
                        src={assetUrl(item.url)}
                        alt={item.caption || ''}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Business Hours */}
            {activeHours.length > 0 && (
              <div className={`rounded-xl p-4 ${t.sectionBg} border ${t.sectionBorder}`}>
                <h3
                  className={`text-sm font-semibold mb-3 flex items-center gap-1.5 ${t.sectionTitle}`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  Hours
                </h3>
                <div className="space-y-1">
                  {activeHours.map((hour) => (
                    <div key={hour.day} className={`flex justify-between text-xs ${t.bio}`}>
                      <span className="font-medium">{hour.day.slice(0, 3)}</span>
                      <span className={hour.closed ? 'opacity-50' : ''}>
                        {hour.closed ? 'Closed' : `${hour.open} - ${hour.close}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Powered by Cardova */}
        {showBadge && <p className={`mt-6 text-xs text-center ${t.badge}`}>Powered by Cardova</p>}
      </div>
    </div>
  );
}
