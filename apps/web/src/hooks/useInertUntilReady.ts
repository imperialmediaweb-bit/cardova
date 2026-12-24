import { useEffect, useState } from 'react';

/**
 * The server sends forms before their code has arrived. Until then nobody can type or submit:
 * the browser would otherwise put the answers in the page address. Spread it on the <form>.
 */
export function useInertUntilReady(): { inert?: '' } {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? {} : { inert: '' };
}
