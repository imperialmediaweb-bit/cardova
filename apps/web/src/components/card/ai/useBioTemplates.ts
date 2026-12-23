import { useState } from 'react';
import { bioTemplates, fillTemplate } from '../../../data/bioTemplates';

/** State of the template being filled in; `title` and `company` prefill matching blanks. */
export function useBioTemplates(title: string, company: string) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});

  const template = bioTemplates.find((t) => t.id === selectedId);
  const prefill: Record<string, string> = { company, specialty: title };

  return {
    template,
    values,
    preview: template ? fillTemplate(template.template, values) : '',
    isComplete: !!template && template.placeholders.every((p) => values[p]?.trim()),
    select: (id: string) => {
      const next = bioTemplates.find((t) => t.id === id);
      if (!next) return;
      setSelectedId(id);
      setValues(Object.fromEntries(next.placeholders.map((p) => [p, prefill[p] || ''])));
    },
    setValue: (placeholder: string, value: string) =>
      setValues({ ...values, [placeholder]: value }),
    reset: () => {
      setSelectedId(null);
      setValues({});
    },
  };
}

export type BioTemplates = ReturnType<typeof useBioTemplates>;
