/** Page to open after logging in. Only invitation links are followed, so `next` cannot lead elsewhere. */
export const afterLogin = (search: URLSearchParams) => {
  const next = search.get('next') ?? '';
  return /^\/join\/[\w-]+$/.test(next) ? next : '/dashboard';
};
