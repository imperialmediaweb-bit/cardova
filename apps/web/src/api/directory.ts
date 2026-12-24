export interface DirectoryFilters {
  q: string;
  profession: string;
  location: string;
}

export const NO_FILTERS: DirectoryFilters = { q: '', profession: '', location: '' };

export const directoryKey = (filters: DirectoryFilters, page: number) => [
  'directory',
  filters,
  page,
];

/** The page before anyone searches; the server fills it in. */
export const DIRECTORY_START = directoryKey(NO_FILTERS, 1);
