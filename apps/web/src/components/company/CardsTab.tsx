import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Pencil, Plus, Trash2, UserRoundCog } from 'lucide-react';
import { cardApi } from '../../api/card';
import { companyApi, type Company, type CompanyCard } from '../../api/company';
import { useCompanyAction } from '../../hooks/useCompany';
import { canManage } from '../../lib/company';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Modal from '../ui/Modal';
import Select from '../ui/Select';
import Spinner from '../ui/Spinner';
import Section, { EmptyNote, Tag } from './Section';

const action =
  'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors';

/** Company cards: create, edit, hand over and delete. */
export default function CardsTab({ company }: { company: Company }) {
  const [creating, setCreating] = useState(false);
  const [assigning, setAssigning] = useState<CompanyCard | null>(null);
  const [name, setName] = useState('');
  const [memberId, setMemberId] = useState('');
  const [reset, setReset] = useState(true);
  const canEdit = canManage(company, 'manage_cards');
  const isOwner = company.me.role === 'owner';

  const { data: cards, isLoading } = useQuery({
    queryKey: ['company', 'cards'],
    queryFn: companyApi.listCards,
  });
  const { data: members } = useQuery({
    queryKey: ['company', 'members'],
    queryFn: companyApi.listMembers,
    enabled: canEdit,
  });
  const { data: ownCards } = useQuery({
    queryKey: ['cards'],
    queryFn: () => cardApi.listCards().then((res) => res.data),
    enabled: isOwner,
  });
  const personalCards = ownCards?.data.filter((card) => !card.companyWorkspace) ?? [];

  const create = useCompanyAction({
    run: () => companyApi.createCard(name.trim(), memberId || null),
    success: 'Card created',
    onDone: () => setCreating(false),
  });
  const assign = useCompanyAction({
    run: ({ cardId, to, clear }: { cardId: string; to: string | null; clear: boolean }) =>
      companyApi.assignCard(cardId, to, clear),
    success: (card) => (card.member ? `Card given to ${card.member.name}` : 'Card unassigned'),
    onDone: () => setAssigning(null),
  });
  const adopt = useCompanyAction({ run: companyApi.adoptCard, success: 'Card added to company' });
  const remove = useCompanyAction({
    run: (cardId: string) => cardApi.deleteCard(cardId),
    success: 'Card deleted',
  });

  const memberOptions = members?.map((member) => (
    <option key={member.id} value={member.id}>
      {member.name}
      {member.jobTitle && ` (${member.jobTitle})`}
    </option>
  ));

  if (isLoading) return <Spinner size="lg" className="py-16" />;

  return (
    <div className="space-y-6">
      <Section
        title="Company cards"
        hint={
          company.plan &&
          `${company.plan.slotsUsed} of ${company.plan.cardLimit ?? 'unlimited'} card slots used, personal cards of the owner included`
        }
        action={
          canEdit && (
            <Button
              size="sm"
              onClick={() => {
                setName('');
                setMemberId('');
                setCreating(true);
              }}
            >
              <Plus className="w-4 h-4 mr-2" />
              New card
            </Button>
          )
        }
      >
        {cards?.length === 0 && (
          <EmptyNote>No company cards yet. Create one, or invite an employee.</EmptyNote>
        )}
        <ul className="divide-y divide-zinc-800">
          {cards?.map((card) => (
            <li
              key={card.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-200 flex flex-wrap items-center gap-2">
                  {card.displayName}
                  {card.overLimit && <Tag tone="warn">Over plan limit</Tag>}
                  {!card.isPublished && <Tag>Offline</Tag>}
                </p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  /{card.username} ·{' '}
                  {card.member ? (
                    `assigned to ${card.member.name}`
                  ) : (
                    <span className="text-amber-400">unassigned</span>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap -ml-2.5 sm:ml-0">
                <a className={action} href={`/${card.username}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="w-3.5 h-3.5" />
                  View
                </a>
                {canEdit && (
                  <>
                    <Link className={action} to={`/company/cards/${card.id}`}>
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </Link>
                    <button
                      type="button"
                      className={action}
                      onClick={() => {
                        setMemberId(card.member?.id ?? '');
                        setReset(true);
                        setAssigning(card);
                      }}
                    >
                      <UserRoundCog className="w-3.5 h-3.5" />
                      {card.member ? 'Replace' : 'Assign'}
                    </button>
                    <button
                      type="button"
                      className={`${action} hover:text-red-400`}
                      aria-label={`Delete card ${card.username}`}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Delete /${card.username}? Its leads and analytics are deleted too. To give it to someone else, use ${card.member ? 'Replace' : 'Assign'} instead.`,
                          )
                        )
                          remove.mutate(card.id);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Section>

      {isOwner && personalCards.length > 0 && (
        <Section
          title="Your personal cards"
          hint="Add one to the company to give it the company branding. It keeps its address and uses no extra slot."
        >
          <ul className="divide-y divide-zinc-800">
            {personalCards.map((card) => (
              <li key={card.id} className="py-3 flex items-center justify-between gap-3">
                <p className="text-sm text-zinc-300 min-w-0 truncate">
                  {card.displayName} <span className="text-zinc-500">/{card.username}</span>
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => adopt.mutate(card.id)}
                  disabled={adopt.isPending}
                >
                  Add to company
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Modal isOpen={creating} onClose={() => setCreating(false)} title="New company card">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Select
            label="Assign to"
            value={memberId}
            onChange={(e) => {
              setMemberId(e.target.value);
              const person = members?.find((member) => member.id === e.target.value);
              if (person) setName(person.name);
            }}
          >
            <option value="">Nobody yet</option>
            {memberOptions}
          </Select>
          <Input
            label="Name on the card"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" className="w-full" isLoading={create.isPending}>
            Create card
          </Button>
        </form>
      </Modal>

      <Modal
        isOpen={!!assigning}
        onClose={() => setAssigning(null)}
        title={assigning ? `Who uses /${assigning.username}?` : ''}
      >
        {assigning && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              assign.mutate({ cardId: assigning.id, to: memberId || null, clear: reset });
            }}
          >
            <Select label="Employee" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              <option value="">Nobody (card goes offline)</option>
              {memberOptions}
            </Select>
            {memberId && (
              <label className="flex items-start gap-3 text-sm text-zinc-300">
                <input
                  type="checkbox"
                  className="mt-0.5 w-4 h-4 accent-amber-500"
                  checked={reset}
                  onChange={(e) => setReset(e.target.checked)}
                />
                <span>
                  Start fresh for this person
                  <span className="block text-xs text-zinc-500">
                    Clears the previous photo, bio, links and contact details. The card keeps its
                    address and QR code. Its leads stay with the company and with the card.
                  </span>
                </span>
              </label>
            )}
            <Button type="submit" className="w-full" isLoading={assign.isPending}>
              Save
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
