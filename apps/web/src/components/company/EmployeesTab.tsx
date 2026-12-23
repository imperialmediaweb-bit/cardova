import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, Link2, Pencil, Power, Trash2, UserPlus, X } from 'lucide-react';
import { companyApi, type Company, type InviteResult, type Member } from '../../api/company';
import { getErrorMessage } from '../../api/errors';
import { useCompanyAction } from '../../hooks/useCompany';
import { canManage } from '../../lib/company';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import Spinner from '../ui/Spinner';
import InviteLink from './InviteLink';
import PersonForm from './PersonForm';
import Section, { Tag } from './Section';

const errorOf = ({ error }: { error: unknown }) =>
  error ? getErrorMessage(error, 'Something went wrong. Please try again.') : null;

const iconButton =
  'p-2 rounded-lg text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-colors';

/** Everyone in the company, with invitations, permissions and removal. */
export default function EmployeesTab({ company }: { company: Company }) {
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);
  const canEdit = canManage(company, 'manage_employees');
  const isOwner = company.me.role === 'owner';

  const { data: members, isLoading } = useQuery({
    queryKey: ['company', 'members'],
    queryFn: companyApi.listMembers,
  });
  const { data: invites } = useQuery({
    queryKey: ['company', 'invites'],
    queryFn: companyApi.listInvites,
    enabled: canEdit,
  });

  const invite = useCompanyAction({
    run: companyApi.invite,
    onDone: (result) => {
      setInviting(false);
      setInviteResult(result);
    },
  });
  const resend = useCompanyAction({ run: companyApi.resendInvite, onDone: setInviteResult });
  const cancel = useCompanyAction({ run: companyApi.cancelInvite, success: 'Invitation canceled' });
  const update = useCompanyAction({
    run: ({ id, ...data }: { id: string } & Parameters<typeof companyApi.updateMember>[1]) =>
      companyApi.updateMember(id, data),
    success: 'Employee updated',
    onDone: () => setEditing(null),
  });
  const remove = useCompanyAction({ run: companyApi.removeMember, success: 'Employee removed' });

  if (isLoading) return <Spinner size="lg" className="py-16" />;

  return (
    <Section
      title="Employees"
      hint="Removing someone frees their card, so you can give it to the next person without using another slot."
      action={
        canEdit && (
          <Button size="sm" onClick={() => setInviting(true)}>
            <UserPlus className="w-4 h-4 mr-2" />
            Invite employee
          </Button>
        )
      }
    >
      <ul className="divide-y divide-zinc-800">
        {members?.map((member) => {
          const editable =
            canEdit && (isOwner || member.role === 'employee') && member.id !== undefined;
          const place = [member.jobTitle, member.department?.name, member.location?.name]
            .filter(Boolean)
            .join(' · ');
          return (
            <li key={member.id} className="py-4 flex items-start justify-between gap-3">
              <div className={`min-w-0 ${member.active ? '' : 'opacity-60'}`}>
                <p className="text-sm font-medium text-zinc-200 flex flex-wrap items-center gap-2">
                  {member.name}
                  {member.role !== 'employee' && <Tag tone="brass">{member.role}</Tag>}
                  {!member.active && <Tag tone="warn">Deactivated</Tag>}
                </p>
                <p className="text-xs text-zinc-500 break-all">{member.email}</p>
                {place && <p className="text-xs text-zinc-400 mt-0.5">{place}</p>}
                <p className="text-xs mt-1">
                  {member.cards.length === 0 ? (
                    <span className="text-zinc-600">No company card</span>
                  ) : (
                    member.cards.map((card) => (
                      <a
                        key={card.id}
                        href={`/${card.username}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mr-3 text-brass-400 hover:text-brass-300"
                      >
                        /{card.username}
                      </a>
                    ))
                  )}
                </p>
              </div>
              {editable && (
                <div className="flex flex-shrink-0">
                  <button
                    type="button"
                    className={iconButton}
                    aria-label={`Edit ${member.name}`}
                    title="Edit"
                    onClick={() => setEditing(member)}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {member.role !== 'owner' && (
                    <>
                      <button
                        type="button"
                        className={iconButton}
                        aria-label={`${member.active ? 'Deactivate' : 'Reactivate'} ${member.name}`}
                        title={member.active ? 'Deactivate' : 'Reactivate'}
                        onClick={() => {
                          if (
                            !member.active ||
                            window.confirm(
                              `Deactivate ${member.name}? Their company card goes offline and they lose access until you reactivate them.`,
                            )
                          )
                            update.mutate({ id: member.id, active: !member.active });
                        }}
                      >
                        <Power className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        className={`${iconButton} hover:text-red-400`}
                        aria-label={`Remove ${member.name}`}
                        title="Remove"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Remove ${member.name}? Their company card goes offline and stays in your company, ready for someone else.`,
                            )
                          )
                            remove.mutate(member.id);
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
        {invites?.map((item) => (
          <li key={item.id} className="py-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-zinc-300 flex flex-wrap items-center gap-2">
                <Clock className="w-4 h-4 text-zinc-500" />
                {item.name || item.email}
                {item.role === 'admin' && <Tag tone="brass">admin</Tag>}
                <Tag>
                  {new Date(item.expiresAt) < new Date()
                    ? 'invitation expired'
                    : 'invitation pending'}
                </Tag>
              </p>
              <p className="text-xs text-zinc-500 break-all mt-0.5">{item.email}</p>
            </div>
            <div className="flex flex-shrink-0">
              <button
                type="button"
                className={iconButton}
                aria-label={`New link for ${item.email}`}
                title="Send again and get a new link"
                onClick={() => resend.mutate(item.id)}
                disabled={resend.isPending}
              >
                <Link2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                className={`${iconButton} hover:text-red-400`}
                aria-label={`Cancel invitation for ${item.email}`}
                title="Cancel invitation"
                onClick={() => {
                  if (window.confirm(`Cancel the invitation for ${item.email}?`))
                    cancel.mutate(item.id);
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <Modal isOpen={inviting} onClose={() => setInviting(false)} title="Invite an employee">
        <PersonForm
          company={company}
          saving={invite.isPending}
          error={errorOf(invite)}
          onSubmit={invite.mutate}
        />
      </Modal>
      <Modal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.name}` : ''}
      >
        {editing && (
          <PersonForm
            company={company}
            member={editing}
            saving={update.isPending}
            error={errorOf(update)}
            onSubmit={({ email: _email, cardId: _cardId, resetCard: _resetCard, ...data }) =>
              update.mutate({ id: editing.id, ...data })
            }
          />
        )}
      </Modal>
      <InviteLink result={inviteResult} onClose={() => setInviteResult(null)} />
    </Section>
  );
}
