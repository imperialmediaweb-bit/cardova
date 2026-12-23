import { useState } from 'react';
import toast from 'react-hot-toast';
import { aiApi, AIProvider } from '../../../api/ai';
import { getErrorMessage } from '../../../api/errors';

export type BioTone = 'professional' | 'friendly' | 'creative';

/** Form and result of the AI bio generator. */
export function useBioGenerator(defaultTitle: string, defaultCompany: string) {
  const [jobTitle, setJobTitle] = useState(defaultTitle);
  const [company, setCompany] = useState(defaultCompany);
  const [keywords, setKeywords] = useState('');
  const [tone, setTone] = useState<BioTone>('professional');
  const [provider, setProvider] = useState<AIProvider>('openai');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    const keywordList = keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    if (!jobTitle || !company || keywordList.length === 0) {
      toast.error('Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const res = await aiApi.generateBio({
        jobTitle,
        company,
        keywords: keywordList,
        tone,
        provider,
      });
      setBio(res.data.data.bio);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate bio'));
    } finally {
      setLoading(false);
    }
  };

  return {
    jobTitle,
    setJobTitle,
    company,
    setCompany,
    keywords,
    setKeywords,
    tone,
    setTone,
    provider,
    setProvider,
    bio,
    clearBio: () => setBio(''),
    loading,
    generate,
  };
}

export type BioGenerator = ReturnType<typeof useBioGenerator>;
