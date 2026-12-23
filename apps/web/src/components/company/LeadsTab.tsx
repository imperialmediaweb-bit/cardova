import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CheckCheck, Download, Mail, Phone, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { companyApi, type LeadFilter } from '../../api/company';
import { getErrorMessage } from '../../api/errors';
import { useCompanyAction } from '../../hooks/useCompany';
import { downloadBlob } from '../../lib/download';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Spinner from '../ui/Spinner';
import Section, { EmptyNote, Tag } from './Section';

/** Leads from every company card, with filters and a spreadsheet export. */
export default function LeadsTab() {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<LeadFilter>({});
  const [exporting, setExporting] = useState(false);
  const change = (next: LeadFilter) => {
    setFilter((current) => ({ ...current, ...next }));
    setPage(1);
  };

  const { data: cards } = useQuery({
    queryKey: ['company', 'cards'],
    queryFn: companyApi.listCards,
  });
  const { data, isLoading } = useQuery({
    queryKey: ['company', 'leads', page, filter],
    queryFn: () => companyApi.listLeads({ ...filter, page }),
    placeholderData: keepPreviousData,
  });
  const markRead = useCompanyAction({ run: (id: string) => companyApi.setLeadRead(id, true) });
  const remove = useCompanyAction({ run: companyApi.deleteLead, success: 'Lead deleted' });

  const exportLeads = async () => {
    setExporting(true);
    try {
      downloadBlob(await companyApi.exportLeads(filter), 'company-leads.csv');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Export failed'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Section
      title="Company leads"
      hint={data && `${data.total} found · ${data.unread} new`}
      action={
        <Button size="sm" variant="secondary" onClick={exportLeads} isLoading={exporting}>
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      }
    >
      <div className="grid sm:grid-cols-3 gap-3 mb-4">
        <Input
          label="Search"
          value={filter.search ?? ''}
          onChange={(e) => change({ search: e.target.value || undefined })}
          placeholder="Name, email, message"
        />
        <Select
          label="Card"
          value={filter.cardId ?? ''}
          onChange={(e) => change({ cardId: e.target.value || undefined })}
        >
          <option value="">All cards</option>
          {cards?.map((card) => (
            <option key={card.id} value={card.id}>
              {card.displayName}
            </option>
          ))}
        </Select>
        <Select
          label="Status"
          value={filter.unread ?? ''}
          onChange={(e) => change({ unread: e.target.value === 'true' ? 'true' : undefined })}
        >
          <option value="">All leads</option>
          <option value="true">New only</option>
        </Select>
      </div>

      {isLoading && <Spinner size="lg" className="py-12" />}
      {data?.leads.length === 0 && (
        <EmptyNote>
          No leads here. Turn on the lead form in a card&apos;s Integrations to collect them.
        </EmptyNote>
      )}
      <ul className="divide-y divide-zinc-800">
        {data?.leads.map((lead) => (
          <li key={lead.id} className="py-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-200 flex flex-wrap items-center gap-2">
                {lead.name}
                {!lead.isRead && <Tag tone="brass">New</Tag>}
              </p>
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400 mt-1">
                <a
                  href={`mailto:${lead.email}`}
                  className="inline-flex items-center gap-1 break-all"
                >
                  <Mail className="w-3 h-3" />
                  {lead.email}
                </a>
                {lead.phone && (
                  <a href={`tel:${lead.phone}`} className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {lead.phone}
                  </a>
                )}
              </p>
              {lead.message && (
                <p className="text-sm text-zinc-300 mt-2 break-words">{lead.message}</p>
              )}
              <p className="text-xs text-zinc-500 mt-2">
                {lead.card.member?.name ?? lead.card.displayName} ·{' '}
                {new Date(lead.createdAt).toLocaleString()}
              </p>
            </div>
            <div className="flex flex-shrink-0">
              {!lead.isRead && (
                <button
                  type="button"
                  aria-label={`Mark ${lead.name} as read`}
                  onClick={() => markRead.mutate(lead.id)}
                  className="p-2 rounded-lg text-zinc-500 hover:text-green-400 hover:bg-zinc-800"
                >
                  <CheckCheck className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                aria-label={`Delete lead ${lead.name}`}
                onClick={() => {
                  if (window.confirm(`Delete the lead from ${lead.name}?`)) remove.mutate(lead.id);
                }}
                className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-zinc-800"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      {data && data.pages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-4 text-sm text-zinc-400">
          <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          {page} of {data.pages}
          <Button
            size="sm"
            variant="ghost"
            disabled={page >= data.pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </Section>
  );
}
