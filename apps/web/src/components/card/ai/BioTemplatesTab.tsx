import { Wand2 } from 'lucide-react';
import Input from '../../ui/Input';
import Button from '../../ui/Button';
import {
  bioTemplates,
  getPlaceholderExample,
  getPlaceholderLabel,
} from '../../../data/bioTemplates';
import type { BioTemplates } from './useBioTemplates';

interface BioTemplatesTabProps {
  templates: BioTemplates;
  onUse: () => void;
}

/** Pick a ready-made bio, then fill in its blanks. */
export default function BioTemplatesTab({ templates, onUse }: BioTemplatesTabProps) {
  const { template } = templates;

  return (
    <div className="space-y-4">
      {!template ? (
        <div className="grid grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-1">
          {bioTemplates.map((tmpl) => (
            <button
              key={tmpl.id}
              onClick={() => templates.select(tmpl.id)}
              className="text-left p-3 rounded-xl border border-zinc-700 hover:border-brass-500 hover:bg-zinc-800/50 transition-all group"
            >
              <span className="text-lg">{tmpl.emoji}</span>
              <p className="text-sm font-medium text-zinc-200 mt-1">{tmpl.label}</p>
              <p className="text-xs text-zinc-500 mt-0.5 line-clamp-2">
                {tmpl.template.substring(0, 60)}...
              </p>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <button
            onClick={templates.reset}
            className="text-xs text-brass-400 hover:text-brass-300 font-medium"
          >
            &larr; Back to templates
          </button>

          <div className="flex items-center gap-2 mb-2">
            <span className="text-lg">{template.emoji}</span>
            <p className="text-sm font-semibold text-zinc-200">{template.label}</p>
          </div>

          {template.placeholders.map((p) => (
            <Input
              key={p}
              label={getPlaceholderLabel(p)}
              value={templates.values[p] || ''}
              onChange={(e) => templates.setValue(p, e.target.value)}
              placeholder={getPlaceholderExample(p)}
            />
          ))}

          {templates.preview && (
            <div className="p-4 bg-zinc-800 rounded-lg border border-zinc-700">
              <p className="text-xs text-zinc-500 mb-1">Preview</p>
              <p className="text-sm text-zinc-300 leading-relaxed">{templates.preview}</p>
            </div>
          )}

          <Button onClick={onUse} className="w-full">
            <Wand2 className="w-4 h-4 mr-2" />
            Use This Bio
          </Button>
        </div>
      )}
    </div>
  );
}
