import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Search, Shield, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi, AdminUser } from '../../api/admin';
import { getErrorMessage } from '../../api/errors';
import { formatPrice } from '../../lib/plan';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';

/** True while anything the customer has will be charged again. */
const renews = (user: AdminUser) => user.subscriptions.some((sub) => !sub.cancelAtPeriodEnd);

/** Every account, with its plan, subscription and role. */
export default function CustomersPanel() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const { data: plans } = useQuery({
    queryKey: ['admin-plans'],
    queryFn: () => adminApi.listPlans().then((r) => r.data.data),
  });

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['admin-users', page, search],
    queryFn: () => adminApi.listUsers(page, search || undefined).then((r) => r.data.data),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    queryClient.invalidateQueries({ queryKey: ['admin-plans'] });
    queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
  };

  const planMutation = useMutation({
    mutationFn: ({ userId, planId }: { userId: string; planId: string }) =>
      adminApi.updateUser(userId, { planId }),
    onSettled: refresh,
    onSuccess: () => {
      toast.success('User updated');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update user')),
  });

  const renewalMutation = useMutation({
    mutationFn: ({ userId, cancel }: { userId: string; cancel: boolean }) =>
      adminApi.setRenewal(userId, cancel),
    onSettled: refresh,
    onSuccess: () => {
      toast.success('Subscription updated');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update subscription')),
  });

  const toggleRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      adminApi.updateUser(userId, { role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('Role updated');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update role')),
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: string) => adminApi.deleteUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      toast.success('User deleted');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete user')),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  return (
    <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-zinc-100">Customers</h2>
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name or email..."
              className="pl-9 pr-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-brass-500 w-64"
            />
          </div>
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
      </div>

      {usersLoading ? (
        <div className="py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          <p className="sm:hidden text-xs text-zinc-600 px-6 py-2">Swipe to see actions →</p>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="text-left px-6 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    User
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Card
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Plan
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Joined
                  </th>
                  <th className="text-right px-6 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {usersData?.users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-sm text-zinc-400">
                      {search ? `No results for "${search}"` : 'No customers yet'}
                    </td>
                  </tr>
                )}
                {usersData?.users.map((u: AdminUser) => (
                  <tr key={u.id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-zinc-200">{u.name}</p>
                      <p className="text-xs text-zinc-500">{u.email}</p>
                    </td>
                    <td className="px-6 py-4">
                      {u.cards?.length ? (
                        <div>
                          <span className="text-sm text-zinc-300">@{u.cards[0].username}</span>
                          <span className="ml-2 text-xs text-zinc-600">
                            {u.cards[0].companyId ? 'company card' : u.cards[0].cardType}
                          </span>
                          {u.cards.length > 1 && (
                            <span className="ml-2 text-xs text-zinc-500">
                              +{u.cards.length - 1} more
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-600">No card</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        aria-label={`Plan for ${u.email}`}
                        title={
                          u.subscriptions.length > 0
                            ? 'Billed through Stripe. Choosing another plan here stops the billing'
                            : 'Change plan'
                        }
                        value={u.plan.id}
                        disabled={planMutation.isPending}
                        onChange={(e) => {
                          const planId = e.target.value;
                          const name = plans?.find((plan) => plan.id === planId)?.name;
                          if (
                            u.subscriptions.length === 0 ||
                            confirm(
                              `${u.name} is billed through Stripe. Billing stops now and they get ${name} without paying. Past payments are not refunded. Continue?`,
                            )
                          ) {
                            planMutation.mutate({ userId: u.id, planId });
                          }
                        }}
                        className="px-2 py-1 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-200 disabled:opacity-70"
                      >
                        {plans?.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.name}
                          </option>
                        )) ?? <option value={u.plan.id}>{u.plan.name}</option>}
                      </select>
                      {u.subscriptions.map((sub) => (
                        <p key={sub.id} className="mt-1 text-xs text-zinc-500 whitespace-nowrap">
                          {u.subscriptions.length > 1 && `${sub.plan.name}: `}
                          {formatPrice(sub.amount)}/{sub.interval},{' '}
                          {sub.cancelAtPeriodEnd ? 'ends' : 'renews'}{' '}
                          {new Date(sub.currentPeriodEnd).toLocaleDateString()}
                          {sub.status === 'past_due' && ' (payment failed)'}
                        </p>
                      ))}
                      {u.subscriptions.length > 1 && (
                        <p className="mt-1 text-xs text-red-400">
                          {u.subscriptions.length} subscriptions are being charged
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {u.role === 'admin' && (
                          <span className="px-2 py-0.5 bg-red-500/20 text-red-400 text-xs font-medium rounded-full">
                            Admin
                          </span>
                        )}
                        {!u.emailVerified && (
                          <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-400 text-xs font-medium rounded-full">
                            Unverified
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-zinc-500">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1">
                        {u.subscriptions.length > 0 && (
                          <button
                            onClick={() => {
                              const cancel = renews(u);
                              if (!cancel || confirm(`Cancel the subscription of ${u.name}?`)) {
                                renewalMutation.mutate({ userId: u.id, cancel });
                              }
                            }}
                            disabled={renewalMutation.isPending}
                            className="px-2 py-1 rounded text-xs font-medium bg-zinc-800 text-zinc-400 hover:bg-zinc-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                          >
                            {renews(u) ? 'Cancel subscription' : 'Resume subscription'}
                          </button>
                        )}
                        <button
                          onClick={() => {
                            const question =
                              u.role === 'admin'
                                ? `Remove ${u.name} (${u.email}) from the administrators?`
                                : `Make ${u.name} (${u.email}) an administrator? They will see and change every account.`;
                            if (confirm(question)) {
                              toggleRoleMutation.mutate({
                                userId: u.id,
                                role: u.role === 'admin' ? 'user' : 'admin',
                              });
                            }
                          }}
                          disabled={toggleRoleMutation.isPending}
                          className={`px-2 py-1 rounded text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                            u.role === 'admin'
                              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                              : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                          }`}
                          title={u.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                        >
                          <Shield className="w-3.5 h-3.5" />
                        </button>
                        {u.role !== 'admin' && (
                          <button
                            onClick={() => {
                              if (confirm(`Delete user ${u.name}? This cannot be undone.`)) {
                                deleteMutation.mutate(u.id);
                              }
                            }}
                            disabled={deleteMutation.isPending}
                            className="px-2 py-1 rounded text-xs font-medium bg-zinc-800 text-zinc-400 hover:bg-red-950 hover:text-red-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Delete User"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {usersData && usersData.pages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800">
              <p className="text-sm text-zinc-500">
                Page {usersData.page} of {usersData.pages} ({usersData.total} users)
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(Math.max(1, page - 1))}
                  disabled={page <= 1}
                  className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPage(Math.min(usersData.pages, page + 1))}
                  disabled={page >= usersData.pages}
                  className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
