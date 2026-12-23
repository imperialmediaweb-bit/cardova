import { Helmet } from 'react-helmet-async';
import type { PublicCardData } from '../../api/public';
import { assetUrl, publicCardUrl } from '../../config/site';

/** Title and social-sharing tags for a public card. */
export default function PublicCardMeta({ card }: { card: PublicCardData }) {
  const image = card.avatarUrl ? assetUrl(card.avatarUrl) : null;
  const role = `${card.title || ''} ${card.company ? `at ${card.company}` : ''}`.trim();
  const description = card.bio || role;

  return (
    <Helmet>
      <title>{card.displayName} — Cardova</title>
      <meta property="og:title" content={card.displayName} />
      <meta property="og:description" content={description || 'Digital business card on Cardova'} />
      {image && <meta property="og:image" content={image} />}
      <meta property="og:url" content={publicCardUrl(card.username)} />
      <meta property="og:type" content="profile" />
      <meta name="twitter:card" content="summary" />
      <meta name="twitter:title" content={card.displayName} />
      <meta name="twitter:description" content={description} />
      {image && <meta name="twitter:image" content={image} />}
    </Helmet>
  );
}
