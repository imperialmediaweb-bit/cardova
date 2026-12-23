import { aiApi, AIProvider } from '../../../api/ai';
import type { CardData, ServiceItem } from '../../../api/card';

/** The parts of a business card the AI can fill in. */
export type BusinessContent = Partial<
  Pick<CardData, 'bio' | 'services' | 'customLinks' | 'businessHours'>
>;

/** Generated items get an id and an icon so the editor can list them like hand-made ones. */
const toServiceItem = (service: Pick<ServiceItem, 'name' | 'description' | 'price'>) => ({
  id: crypto.randomUUID(),
  name: service.name,
  description: service.description,
  price: service.price,
  icon: 'briefcase',
});

export async function generateFullContent(input: {
  businessName: string;
  industry: string;
  location: string;
  provider: AIProvider;
}): Promise<BusinessContent> {
  const res = await aiApi.generateBusinessContent(input);
  const { bio, services, customLinks, businessHours } = res.data.data.content;
  return {
    bio,
    services: (services || []).map(toServiceItem),
    customLinks: (customLinks || []).map((link) => ({
      id: crypto.randomUUID(),
      title: link.title,
      url: link.url,
      icon: link.icon || 'link',
    })),
    businessHours: businessHours || [],
  };
}

export async function generateServicesOnly(input: {
  businessName: string;
  industry: string;
  description: string;
  provider: AIProvider;
}): Promise<BusinessContent> {
  const res = await aiApi.generateServices(input);
  return { services: res.data.data.services.map(toServiceItem) };
}
