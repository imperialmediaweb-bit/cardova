import type { CardData } from '../../../api/card';

/** Fields the server has just persisted, for the card with this id. */
export type SavedCardFields = Partial<CardData> & { id: string };

/** Changes one field of the card being edited. */
export type UpdateField = <K extends keyof CardData>(key: K, value: CardData[K]) => void;
