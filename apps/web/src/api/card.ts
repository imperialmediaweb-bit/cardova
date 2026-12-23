import { client } from './client';

export type CardTheme = 'minimal' | 'bold' | 'glass' | 'neon' | 'sunset' | 'ocean';

export type CardType = 'personal' | 'business';

export interface SocialLinks {
  twitter?: string;
  linkedin?: string;
  github?: string;
  instagram?: string;
  website?: string;
  email?: string;
  phone?: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  description?: string;
  price?: string;
  icon?: string;
}

export interface CustomLink {
  id: string;
  title: string;
  url: string;
  icon?: string;
}

export interface BusinessHour {
  day: string;
  open: string;
  close: string;
  closed: boolean;
}

export interface GalleryItem {
  id: string;
  url: string;
  caption?: string;
}

/** What the signed-in person may do with a card; everything on their own cards. */
export interface CardAccess {
  manage: boolean;
  edit: boolean;
  design: boolean;
  publish: boolean;
  analytics: boolean;
  leads: boolean;
}

/** The company a card belongs to. */
export interface CardCompany {
  id: string;
  name: string;
  logoUrl: string | null;
  primaryColor: string | null;
  cardTheme: CardTheme | null;
  applyBranding: boolean;
}

export interface CardData {
  access?: CardAccess;
  companyWorkspace?: CardCompany | null;
  /** Hidden from the public because the plan includes fewer cards. */
  overLimit?: boolean;
  id: string;
  userId: string;
  username: string;
  displayName: string;
  title: string;
  company: string;
  location: string;
  bio: string;
  avatarUrl: string | null;
  theme: CardTheme;
  isPublished: boolean;
  socialLinks: SocialLinks;
  cardType: CardType;
  services: ServiceItem[];
  customLinks: CustomLink[];
  businessHours: BusinessHour[];
  gallery: GalleryItem[];
  customDomain: string | null;
  domainVerified: boolean;
  webhookUrl: string | null;
  webhookEvents: string[];
  leadFormEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

/** A person's cards, with the slots their plan has in use. */
export interface CardList {
  data: CardData[];
  slotsUsed: number;
}

export const cardApi = {
  listCards: () => client.get<CardList>('/card'),

  createCard: (displayName?: string) =>
    client.post<{ success: boolean; data: CardData }>('/card', { displayName }),

  getCard: (cardId: string) => client.get<{ success: boolean; data: CardData }>(`/card/${cardId}`),

  updateCard: (cardId: string, data: Partial<CardData>) =>
    client.put<{ success: boolean; data: CardData }>(`/card/${cardId}`, data),

  deleteCard: (cardId: string) => client.delete<{ success: boolean }>(`/card/${cardId}`),

  verifyDomain: (cardId: string) =>
    client.post<{
      success: boolean;
      data: {
        customDomain: string | null;
        domainVerified: boolean;
        verified: boolean;
        method: 'cname' | 'a' | null;
        detail: string;
        target: string;
        message: string;
      };
    }>(`/card/${cardId}/verify-domain`),

  uploadAvatar: (cardId: string, file: File) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return client.post<{ success: boolean; data: { avatarUrl: string } }>(
      `/card/${cardId}/upload-avatar`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
  },

  uploadGalleryImage: (cardId: string, file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return client.post<{ success: boolean; data: { url: string } }>(
      `/card/${cardId}/upload-gallery`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
  },

  getQRCode: (cardId: string) => client.get(`/card/${cardId}/qr`, { responseType: 'blob' }),

  getVCF: (cardId: string) => client.get(`/card/${cardId}/vcf`, { responseType: 'blob' }),
};
