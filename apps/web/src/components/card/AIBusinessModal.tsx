import { useState, useEffect } from 'react';
import { Sparkles, Zap, CheckCircle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';
import { aiApi, AIProvider } from '../../api/ai';
import { getErrorMessage } from '../../api/errors';
import { BusinessContent, generateFullContent, generateServicesOnly } from './ai/businessContent';
import BusinessPreview from './ai/BusinessPreview';
import ModalTabs from './ai/ModalTabs';
import ProviderPicker, { providerName } from './ai/ProviderPicker';

interface AIBusinessModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerated: (content: BusinessContent) => void;
  defaultCompany?: string;
  defaultLocation?: string;
}

type GenerateMode = 'all' | 'services';

const MODES: { id: GenerateMode; label: string; icon: React.ElementType }[] = [
  { id: 'all', label: 'Full Business Setup', icon: Zap },
  { id: 'services', label: 'Services Only', icon: Sparkles },
];

export default function AIBusinessModal({
  isOpen,
  onClose,
  onGenerated,
  defaultCompany = '',
  defaultLocation = '',
}: AIBusinessModalProps) {
  const [mode, setMode] = useState<GenerateMode>('all');
  const [businessName, setBusinessName] = useState(defaultCompany);
  const [industry, setIndustry] = useState('');
  const [location, setLocation] = useState(defaultLocation);
  const [description, setDescription] = useState('');
  const [provider, setProvider] = useState<AIProvider>('openai');
  const [availableProviders, setAvailableProviders] = useState<AIProvider[]>(['openai']);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<BusinessContent | null>(null);

  useEffect(() => {
    if (isOpen) {
      setBusinessName(defaultCompany);
      setLocation(defaultLocation);
      aiApi
        .getProviders()
        .then((res) => {
          setAvailableProviders(res.data.data.providers);
        })
        .catch(() => {});
    }
  }, [isOpen, defaultCompany, defaultLocation]);

  const handleModeChange = (next: GenerateMode) => {
    setMode(next);
    setPreview(null);
  };

  const handleGenerate = async () => {
    if (!businessName.trim() || !industry.trim()) {
      toast.error('Business name and industry are required');
      return;
    }

    setLoading(true);
    setPreview(null);
    try {
      setPreview(
        mode === 'all'
          ? await generateFullContent({ businessName, industry, location, provider })
          : await generateServicesOnly({ businessName, industry, description, provider }),
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'AI generation failed. Try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!preview) return;
    onGenerated(preview);
    handleClose();
    toast.success('Business content applied!');
  };

  const handleClose = () => {
    setPreview(null);
    setIndustry('');
    setDescription('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="AI Business Assistant">
      <div className="space-y-4">
        <ModalTabs tabs={MODES} value={mode} onChange={handleModeChange} />
        <ProviderPicker available={availableProviders} value={provider} onChange={setProvider} />

        <Input
          label="Business Name"
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          placeholder="e.g. Luminous Digital Agency"
        />
        <Input
          label="Industry / Category"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          placeholder="e.g. Digital Marketing, Restaurant, Photography"
        />
        {mode === 'all' && (
          <Input
            label="Location (optional)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Bucharest, Romania"
          />
        )}
        {mode === 'services' && (
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-zinc-300">
              Description (optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe what your business does..."
              rows={2}
              maxLength={500}
              className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-brass-500 focus:border-transparent transition-colors resize-none text-sm"
            />
          </div>
        )}

        {preview && <BusinessPreview content={preview} />}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          {preview ? (
            <>
              <Button onClick={handleApply} className="flex-1">
                <CheckCircle className="w-4 h-4 mr-2" />
                Apply to Card
              </Button>
              <Button variant="secondary" onClick={handleGenerate} isLoading={loading}>
                Regenerate
              </Button>
            </>
          ) : (
            <Button onClick={handleGenerate} isLoading={loading} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating with {providerName(provider)}...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate with {providerName(provider)}
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
