import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { adminApi, AdminCompany } from '../../api/admin';
import { getErrorMessage } from '../../api/errors';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Modal from '../ui/Modal';
import Spinner from '../ui/Spinner';

/** Runs an admin change on companies and refreshes the lists. */
function useAdminAction(success: string, detailRemains = true) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-companies'] });
      if (detailRemains) queryClient.invalidateQueries({ queryKey: ['admin-company'] });
      toast.success(success);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Something went wrong')),
  });
}

function CompanyDetail({
  id,
  onRenamed,
  onClosed,
}: {
  id: string;
  onRenamed: (name: string) => void;
  onClosed: () => void;
}) {
  const { data: company } = useQuery({
    queryKey: ['admin-company', id],
    queryFn: () => adminApi.getCompany(id).then((r) => r.data.data),
  });
  const [name, setName] = useState<string | null>(null);
  const update = useAdminAction('Company updated');
  const remove = useAdminAction('Company deleted', false);
  const busy = update.isPending || remove.isPending;

  if (!company) return <Spinner size="lg" className="py-12" />;

  return (
    <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-1 -mr-1">
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const newName = (name ?? company.name).trim();
          update.mutate(() => adminApi.updateCompany(id, { name: newName }), {
            onSuccess: () => onRenamed(newName),
          });
        }}
      >
        <div className="flex-1">
          <Input
            label="Company name"
            required
            maxLength={100}
            value={name ?? company.name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" disabled={busy || name === null}>
          Rename
        </Button>
      </form>

      <p className="text-sm text-zinc-400 break-words">
        Owner: {company.owner.name} ({company.owner.email}), {company.owner.plan.name} plan
        <br />
        People: {company.members} · Cards: {company.cards} · Leads: {company.leads} · Pending
        invitations: {company.invites}
      </p>

      <div>
        <h3 className="text-sm font-semibold text-zinc-200 mb-1">Employees</h3>
        <ul className="divide-y divide-zinc-800">
          {company.employeeList.map((member) => (
            <li key={member.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-zinc-300">
                  {member.name} <span className="text-zinc-500">({member.role})</span>
                  {!member.active && <span className="text-amber-400"> deactivated</span>}
                </p>
                <p className="text-xs text-zinc-500 break-all">{member.email}</p>
              </div>
              {member.role !== 'owner' && (
                <div className="flex flex-shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() =>
                      update.mutate(() => adminApi.setEmployeeActive(id, member.id, !member.active))
                    }
                  >
                    {member.active ? 'Deactivate' : 'Reactivate'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Remove ${member.name} from ${company.name}?`))
                        update.mutate(() => adminApi.removeEmployee(id, member.id));
                    }}
                  >
                    Remove
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      {company.cardList.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-zinc-200 mb-2">Cards</h3>
          <ul className="space-y-1 text-sm">
            {company.cardList.map((card) => (
              <li key={card.id} className="text-zinc-400">
                <a
                  href={`/${card.username}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-brass-400"
                >
                  /{card.username}
                </a>{' '}
                {card.displayName}
                {!card.isPublished && ' (offline)'}
                {card.overLimit && ' (over plan limit)'}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-4 border-t border-zinc-800">
        <Button
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() => {
            if (
              company.suspended ||
              window.confirm(
                `Suspend ${company.name}? Its workspace closes and its cards go offline.`,
              )
            )
              update.mutate(() => adminApi.updateCompany(id, { suspended: !company.suspended }));
          }}
        >
          {company.suspended ? 'Lift suspension' : 'Suspend company'}
        </Button>
        <Button
          variant="danger"
          size="sm"
          disabled={busy}
          onClick={() => {
            if (window.confirm(`Delete ${company.name}? Accounts are kept. This cannot be undone.`))
              remove.mutate(() => adminApi.deleteCompany(id), { onSuccess: onClosed });
          }}
        >
          Delete company
        </Button>
      </div>
    </div>
  );
}

/** Every company on the site: find, open, suspend and delete. */
export default function CompaniesPanel() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<AdminCompany | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['admin-companies', page, search],
    queryFn: () => adminApi.listCompanies(page, search || undefined).then((r) => r.data.data),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5">
      <div className="max-w-sm mb-4">
        <Input
          label="Search companies"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Company, owner or email"
        />
      </div>
      {isLoading && <Spinner size="lg" className="py-12" />}
      {data?.companies.length === 0 && (
        <p className="py-8 text-sm text-center text-zinc-500">No companies found.</p>
      )}
      <ul className="divide-y divide-zinc-800">
        {data?.companies.map((company) => (
          <li key={company.id} className="py-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-200">
                {company.name}
                {company.suspended && (
                  <span className="ml-2 text-xs text-amber-400">Suspended</span>
                )}
              </p>
              <p className="text-xs text-zinc-500 break-all">
                {company.owner.name} · {company.owner.email} · {company.owner.plan.name}
              </p>
              <p className="text-xs text-zinc-400 mt-0.5">
                People: {company.members} · Cards: {company.cards} · Since{' '}
                {new Date(company.createdAt).toLocaleDateString()}
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setOpen(company)}>
              Manage
            </Button>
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
      <Modal isOpen={!!open} onClose={() => setOpen(null)} title={open?.name ?? ''}>
        {open && (
          <CompanyDetail
            id={open.id}
            onRenamed={(name) => setOpen({ ...open, name })}
            onClosed={() => setOpen(null)}
          />
        )}
      </Modal>
    </div>
  );
}
