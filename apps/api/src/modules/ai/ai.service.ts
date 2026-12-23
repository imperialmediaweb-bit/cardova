import { z } from 'zod';
import { generateWithLLM, getAvailableProviders, LLMProvider } from '../../config/llm';
import { prisma } from '../../config/prisma';
import { hasFeature } from '../plans/features';
import { AppError } from '../../middleware/errorHandler';

const FREE_AI_CREDITS = 10;

// Strip markdown code fences that LLMs often wrap JSON in, then parse + validate
function parseAIJson<T>(raw: string, schema: z.ZodSchema<T>): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new AppError('AI returned invalid format. Please try again.', 500);
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new AppError('AI returned unexpected data. Please try again.', 500);
  }
  return result.data;
}

const aiServiceSchema = z.array(
  z.object({
    name: z.string(),
    description: z.string().optional().default(''),
    price: z.string().optional().default(''),
  }),
);

const aiBusinessContentSchema = z.object({
  bio: z.string().optional().default(''),
  services: aiServiceSchema.optional().default([]),
  businessHours: z
    .array(
      z.object({
        day: z.string(),
        open: z.string().optional().default(''),
        close: z.string().optional().default(''),
        closed: z.boolean().optional().default(false),
      }),
    )
    .optional()
    .default([]),
  customLinks: z
    .array(
      z.object({
        title: z.string(),
        url: z.string(),
        icon: z.string().optional().default('link'),
      }),
    )
    .optional()
    .default([]),
});

const aiLinkedInSchema = z.object({
  displayName: z.string().optional().default(''),
  title: z.string().optional().default(''),
  company: z.string().optional().default(''),
  location: z.string().optional().default(''),
  bio: z.string().optional().default(''),
});

const toneInstructions: Record<string, string> = {
  professional: 'Use a polished, confident, and professional tone.',
  friendly: 'Use a warm, approachable, and conversational tone.',
  creative: 'Use a bold, unique, and memorable tone that stands out.',
};

export class AIService {
  static async generateBio(
    userId: string,
    jobTitle: string,
    company: string,
    keywords: string[],
    tone: string = 'professional',
    provider: LLMProvider = 'openai',
  ) {
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { plan: true } });
    if (!user) throw new AppError('User not found', 404);

    if (!hasFeature(user.plan, 'unlimited_ai') && user.aiCreditsUsed >= FREE_AI_CREDITS) {
      throw new AppError(
        `You've used all ${FREE_AI_CREDITS} free AI credits. Upgrade your plan for unlimited bio generation.`,
        403,
      );
    }

    const bio = await generateWithLLM(provider, {
      messages: [
        {
          role: 'system',
          content: `You are a professional bio writer for digital business cards. Write a 2-3 sentence first-person bio. Guidelines:
- Be specific to the person's role and industry
- Sound human and authentic, not corporate
- Avoid clichés: "passionate", "results-driven", "leveraging", "synergy", "innovative"
- ${toneInstructions[tone] || toneInstructions.professional}
- Return ONLY the bio text, nothing else`,
        },
        {
          role: 'user',
          content: `Job title: ${jobTitle}. Company: ${company}. Keywords: ${keywords.join(', ')}.`,
        },
      ],
      maxTokens: 200,
      temperature: tone === 'creative' ? 0.9 : tone === 'friendly' ? 0.8 : 0.7,
    });

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { aiCreditsUsed: { increment: 1 } },
    });

    return {
      bio,
      creditsUsed: updatedUser.aiCreditsUsed,
      creditsTotal: hasFeature(user.plan, 'unlimited_ai') ? null : FREE_AI_CREDITS,
      provider,
    };
  }

  static async improveBio(userId: string, currentBio: string, provider: LLMProvider = 'openai') {
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { plan: true } });
    if (!user) throw new AppError('User not found', 404);

    if (!hasFeature(user.plan, 'bio_improve')) {
      throw new AppError('Upgrade your plan to use AI bio improvement.', 403);
    }

    const bio = await generateWithLLM(provider, {
      messages: [
        {
          role: 'system',
          content: `You are a professional bio editor for digital business cards. Improve the given bio while preserving the person's voice and key information. Make it more concise, impactful, and natural-sounding. Fix grammar and awkward phrasing. Return ONLY the improved bio text, nothing else.`,
        },
        {
          role: 'user',
          content: `Improve this bio: "${currentBio}"`,
        },
      ],
      maxTokens: 200,
      temperature: 0.7,
    });

    return { bio, provider };
  }

  static async generateServices(
    userId: string,
    businessName: string,
    industry: string,
    description: string,
    provider: LLMProvider = 'openai',
  ) {
    await AIService.checkCredits(userId);

    const result = await generateWithLLM(provider, {
      messages: [
        {
          role: 'system',
          content: `You are a business consultant helping create service listings for a digital business card. Generate 4-6 services that this business would offer. Return a JSON array of objects with: name (service name, max 60 chars), description (1 sentence, max 150 chars), price (realistic price or price range like "$50-100" or "From $199" or "Free consultation"). Return ONLY valid JSON array, no markdown.`,
        },
        {
          role: 'user',
          content: `Business: ${businessName}. Industry: ${industry}. Description: ${description}`,
        },
      ],
      maxTokens: 800,
      temperature: 0.7,
    });

    await prisma.user.update({
      where: { id: userId },
      data: { aiCreditsUsed: { increment: 1 } },
    });

    const services = parseAIJson(result, aiServiceSchema);
    return { services, provider };
  }

  static async generateBusinessContent(
    userId: string,
    businessName: string,
    industry: string,
    location: string,
    provider: LLMProvider = 'openai',
  ) {
    await AIService.checkCredits(userId);

    const result = await generateWithLLM(provider, {
      messages: [
        {
          role: 'system',
          content: `You are a business branding expert. Generate complete business card content. Return a JSON object with:
- bio: string (2-3 sentences about the business, first person plural "we", max 300 chars)
- services: array of {name, description, price} (4-6 services, realistic)
- businessHours: array of {day, open, close, closed} for Mon-Sun (realistic for the industry)
- customLinks: array of {title, url, icon} (3-4 relevant links like "Book Appointment", "Menu", "Portfolio" etc. Use placeholder URLs like https://example.com/book)

Icons for customLinks can be: link, calendar, menu, shopping-bag, camera, file-text, map, star
Return ONLY valid JSON, no markdown.`,
        },
        {
          role: 'user',
          content: `Business: ${businessName}. Industry: ${industry}. Location: ${location || 'Not specified'}`,
        },
      ],
      maxTokens: 1500,
      temperature: 0.7,
    });

    await prisma.user.update({
      where: { id: userId },
      data: { aiCreditsUsed: { increment: 1 } },
    });

    const content = parseAIJson(result, aiBusinessContentSchema);
    return { content, provider };
  }

  static getProviders() {
    return getAvailableProviders();
  }

  static async importFromLinkedIn(
    userId: string,
    linkedinUrl: string,
    provider: LLMProvider = 'openai',
  ) {
    await AIService.checkCredits(userId);
    const result = await generateWithLLM(provider, {
      messages: [
        {
          role: 'system',
          content: `You are a digital business card creator. Given a LinkedIn profile URL, create realistic card content based on what you can infer from the URL pattern. Return a JSON object with: displayName, title, company, location, bio (2-3 sentences first person). Return ONLY valid JSON.`,
        },
        { role: 'user', content: `LinkedIn URL: ${linkedinUrl}` },
      ],
      maxTokens: 400,
      temperature: 0.7,
    });
    await prisma.user.update({ where: { id: userId }, data: { aiCreditsUsed: { increment: 1 } } });
    const content = parseAIJson(result, aiLinkedInSchema);
    return { content, provider };
  }

  private static async checkCredits(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { plan: true } });
    if (!user) throw new AppError('User not found', 404);
    if (!hasFeature(user.plan, 'unlimited_ai') && user.aiCreditsUsed >= FREE_AI_CREDITS) {
      throw new AppError(
        `You've used all ${FREE_AI_CREDITS} free AI credits. Upgrade your plan for unlimited AI generation.`,
        403,
      );
    }
  }
}
