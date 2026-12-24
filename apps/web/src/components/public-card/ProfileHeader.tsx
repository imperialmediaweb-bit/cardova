import { Mail, MapPin, Phone } from 'lucide-react';
import type { ClickType, PublicCardData } from '../../api/public';
import { assetUrl } from '../../config/site';
import { brandButton } from '../../lib/company';
import { getActiveSocials } from '../card/cardDisplay';
import CompanyLogo from '../card/CompanyLogo';
import type { PublicCardTheme } from './themes';

interface ProfileHeaderProps {
  card: PublicCardData;
  theme: PublicCardTheme;
  onTrack: (type: ClickType, target?: string) => void;
}

/** Photo, name, bio, social icons and the main contact buttons. */
export default function ProfileHeader({ card, theme: t, onTrack }: ProfileHeaderProps) {
  const imgSrc = card.avatarUrl ? assetUrl(card.avatarUrl) : null;
  const activeSocials = getActiveSocials(card.socialLinks);
  const { email, phone } = card.socialLinks ?? {};

  return (
    <div className="flex flex-col items-center text-center">
      <CompanyLogo branding={card.branding} />

      {/* Avatar */}
      <div className="w-28 h-28 rounded-full overflow-hidden mb-5 ring-4 ring-white/10">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={card.displayName}
            width={112}
            height={112}
            fetchPriority="high"
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center bg-brass-400 text-zinc-950 text-3xl font-bold"
            style={brandButton(card.branding?.color)}
          >
            {card.displayName.charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      {/* Name */}
      <h1 className={`text-2xl font-bold ${t.name}`}>{card.displayName}</h1>

      {/* Title & Company */}
      {(card.title || card.company) && (
        <p className={`text-sm mt-1.5 ${t.subtitle}`}>
          {card.title}
          {card.title && card.company && ' at '}
          {card.company}
        </p>
      )}

      {/* Location */}
      {card.location && (
        <p className={`text-xs mt-1 flex items-center gap-1 ${t.subtitle}`}>
          <MapPin className="w-3 h-3" />
          {card.location}
        </p>
      )}

      {/* Bio */}
      {card.bio && <p className={`text-sm mt-5 leading-relaxed ${t.bio}`}>{card.bio}</p>}

      {/* Social Icons */}
      {activeSocials.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2.5 mt-6">
          {activeSocials.map(({ key, icon: Icon, label, value, href, target }) => (
            <a
              key={key}
              href={href}
              target={target}
              rel="noopener noreferrer"
              title={label}
              onClick={() => onTrack(key, value)}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${t.iconBg}`}
            >
              <Icon className="w-5 h-5" />
            </a>
          ))}
        </div>
      )}

      {/* Contact Button */}
      {(email || phone) && (
        <a
          href={phone ? `tel:${phone}` : `mailto:${email}`}
          onClick={() => onTrack('contact', phone ? 'phone' : 'email')}
          className={`mt-6 w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition-colors ${t.contactBtn}`}
          style={brandButton(card.branding?.color)}
        >
          {phone ? <Phone className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
          {phone ? 'Call Me' : 'Contact Me'}
        </a>
      )}
      {phone && email && (
        <a
          href={`mailto:${email}`}
          onClick={() => onTrack('email', email)}
          className={`mt-2 w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm transition-colors ${t.actionBtn}`}
        >
          <Mail className="w-4 h-4" />
          Send Email
        </a>
      )}
    </div>
  );
}
