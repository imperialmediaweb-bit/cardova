import { useState, useEffect } from 'react';
import { FileText, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import { aiApi, AIProvider } from '../../api/ai';
import BioGeneratorTab from './ai/BioGeneratorTab';
import BioTemplatesTab from './ai/BioTemplatesTab';
import ModalTabs from './ai/ModalTabs';
import { useBioGenerator } from './ai/useBioGenerator';
import { useBioTemplates } from './ai/useBioTemplates';

interface AIBioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerated: (bio: string) => void;
  defaultTitle?: string;
  defaultCompany?: string;
}

type Tab = 'templates' | 'ai';

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'templates', label: 'Templates', icon: FileText },
  { id: 'ai', label: 'AI Generate', icon: Sparkles },
];

export default function AIBioModal({
  isOpen,
  onClose,
  onGenerated,
  defaultTitle = '',
  defaultCompany = '',
}: AIBioModalProps) {
  const [tab, setTab] = useState<Tab>('templates');
  const [providers, setProviders] = useState<AIProvider[]>(['openai']);
  // Both tabs keep their state here, so switching between them loses nothing.
  const templates = useBioTemplates(defaultTitle, defaultCompany);
  const generator = useBioGenerator(defaultTitle, defaultCompany);

  useEffect(() => {
    if (!isOpen) return;
    aiApi
      .getProviders()
      .then((res) => setProviders(res.data.data.providers))
      .catch(() => setProviders(['openai']));
  }, [isOpen]);

  const handleClose = () => {
    generator.clearBio();
    templates.reset();
    onClose();
  };

  const applyBio = (bio: string) => {
    onGenerated(bio);
    handleClose();
  };

  const handleUseTemplate = () => {
    if (!templates.isComplete) {
      toast.error('Please fill in all fields');
      return;
    }
    applyBio(templates.preview);
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create Your Bio">
      <div className="space-y-4">
        <ModalTabs tabs={TABS} value={tab} onChange={setTab} />
        {tab === 'templates' ? (
          <BioTemplatesTab templates={templates} onUse={handleUseTemplate} />
        ) : (
          <BioGeneratorTab
            generator={generator}
            providers={providers}
            onUse={() => applyBio(generator.bio)}
          />
        )}
      </div>
    </Modal>
  );
}
