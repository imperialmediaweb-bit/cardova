import { Clock, ExternalLink } from 'lucide-react';
import type { ClickType, PublicCardData } from '../../api/public';
import { assetUrl } from '../../config/site';
import { externalUrl, getLinkIcon, getServiceIcon, hoursLabel } from '../card/cardDisplay';
import type { PublicCardTheme } from './themes';

interface BusinessSectionsProps {
  card: PublicCardData;
  theme: PublicCardTheme;
  onTrack: (type: ClickType, target?: string) => void;
}

/** Services, links, gallery and opening hours shown on business cards. */
export default function BusinessSections({ card, theme: t, onTrack }: BusinessSectionsProps) {
  // Rows left blank in the editor are saved too; skip them here.
  const services = (card.services || []).filter((s) => s.name);
  const customLinks = (card.customLinks || []).filter((l) => l.title && l.url);
  const businessHours = (card.businessHours || []).filter((h) => h.day);
  const gallery = (card.gallery || []).filter((g) => g.url);

  return (
    <div className="mt-6 space-y-4">
      {/* Services */}
      {services.length > 0 && (
        <div className={`rounded-xl p-5 ${t.sectionBg} border ${t.sectionBorder}`}>
          <h3 className={`text-sm font-semibold mb-4 ${t.sectionTitle}`}>Services</h3>
          <div className="space-y-3">
            {services.map((service) => {
              const IconComp = getServiceIcon(service.icon);
              return (
                <div key={service.id} className="flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${t.iconBg}`}
                  >
                    <IconComp className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className={`text-sm font-medium ${t.name}`}>{service.name}</p>
                      {service.price && (
                        <span className={`text-xs font-medium flex-shrink-0 ${t.subtitle}`}>
                          {service.price}
                        </span>
                      )}
                    </div>
                    {service.description && (
                      <p className={`text-xs mt-0.5 leading-relaxed ${t.bio}`}>
                        {service.description}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Custom Links */}
      {customLinks.length > 0 && (
        <div className="space-y-2">
          {customLinks.map((link) => {
            const IconComp = getLinkIcon(link.icon);
            return (
              <a
                key={link.id}
                href={externalUrl(link.url)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onTrack('custom_link', link.title)}
                className={`flex items-center gap-3 px-4 py-3.5 rounded-xl transition-colors ${t.linkBtn}`}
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
      {gallery.length > 0 && (
        <div className={`rounded-xl p-5 ${t.sectionBg} border ${t.sectionBorder}`}>
          <h3 className={`text-sm font-semibold mb-3 ${t.sectionTitle}`}>Gallery</h3>
          <div className="grid grid-cols-3 gap-2">
            {gallery.map((item) => (
              <div
                key={item.id}
                className="aspect-square rounded-lg overflow-hidden group relative"
              >
                <img
                  src={assetUrl(item.url)}
                  alt={item.caption || ''}
                  width={300}
                  height={300}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                {item.caption && (
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-colors flex items-end opacity-0 group-hover:opacity-100">
                    <p className="text-white text-xs p-2 leading-tight">{item.caption}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Business Hours */}
      {businessHours.length > 0 && (
        <div className={`rounded-xl p-5 ${t.sectionBg} border ${t.sectionBorder}`}>
          <h3 className={`text-sm font-semibold mb-3 flex items-center gap-2 ${t.sectionTitle}`}>
            <Clock className="w-4 h-4" />
            Business Hours
          </h3>
          <div className="space-y-1.5">
            {businessHours.map((hour) => (
              <div key={hour.day} className={`flex justify-between text-sm ${t.bio}`}>
                <span className="font-medium">{hour.day}</span>
                <span className={hour.closed ? 'opacity-50' : ''}>{hoursLabel(hour)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
