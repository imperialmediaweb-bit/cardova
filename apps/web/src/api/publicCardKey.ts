/** Where a public card is kept in the query cache; the server fills in the same key. */
export const publicCardKey = (
  card: { domain: string } | { username: string | undefined; src: string | null },
) =>
  'domain' in card ? ['public-card-domain', card.domain] : ['public-card', card.username, card.src];
