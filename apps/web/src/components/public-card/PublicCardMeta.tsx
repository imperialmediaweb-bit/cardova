import { Helmet } from 'react-helmet-async';
import type { PublicCardData } from '../../api/public';
import { absoluteAssetUrl, publicCardUrl, SITE_URL } from '../../config/site';
import { structuredData } from './structuredData';

const DESCRIPTION_LENGTH = 160;

/** Title, sharing tags and search engine data of a public card, all from what the card says. */
export default function PublicCardMeta({ card }: { card: PublicCardData }) {
  const role = [card.title, card.company].filter(Boolean).join(' at ');
  const title = [card.displayName, role].filter(Boolean).join(' — ');
  const text =
    card.bio.replace(/\s+/g, ' ').trim() ||
    [title, card.location].filter(Boolean).join(', ') + '. Contact details and links.';
  const description =
    text.length > DESCRIPTION_LENGTH ? `${text.slice(0, DESCRIPTION_LENGTH - 1).trimEnd()}…` : text;
  const image = card.avatarUrl ? absoluteAssetUrl(card.avatarUrl) : `${SITE_URL}/og.jpg`;
  const url = publicCardUrl(card.username);

  return (
    <Helmet>
      {/* Plans without the Cardova badge get no Cardova name here either. */}
      <title>{card.showBadge ? `${title} | Cardova` : title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:type" content="profile" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />
      <meta property="og:image:alt" content={card.displayName} />
      <meta property="og:url" content={url} />
      <meta name="twitter:card" content={card.avatarUrl ? 'summary' : 'summary_large_image'} />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
      {/* "<" is escaped so nothing typed on a card can close the script. */}
      <script type="application/ld+json">
        {JSON.stringify(structuredData(card)).replace(/</g, '\\u003c')}
      </script>
    </Helmet>
  );
}
