import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Crown } from 'lucide-react';
import { companyApi } from '../../api/company';
import { useCompanyAction } from '../../hooks/useCompany';
import { hasFeature } from '../../lib/plan';
import { useAuthStore } from '../../stores/authStore';
import Button from '../ui/Button';
import Input from '../ui/Input';

/** First step for an owner, or what the workspace offers when the plan has none. */
export default function CreateCompany() {
  const { user } = useAuthStore();
  const [name, setName] = useState('');
  const create = useCompanyAction({ run: companyApi.create, success: 'Company created' });
  const [missing, setMissing] = useState(false);
  const allowed = hasFeature(user, 'teams');

  return (
    <section className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 lg:p-8">
      <Building2 className="w-8 h-8 text-brass-400 mb-3" />
      <h2 className="text-lg font-semibold text-zinc-100">Set up your company</h2>
      <p className="text-sm text-zinc-400 mt-1 mb-5 max-w-xl">
        Invite your employees, give each of them a card with your logo and colors, and see every
        view and lead in one place.
      </p>
      {allowed ? (
        <form
          className="flex flex-col sm:flex-row gap-3 max-w-xl"
          onSubmit={(e) => {
            e.preventDefault();
            setMissing(!name.trim());
            if (name.trim()) create.mutate(name.trim());
          }}
        >
          <div className="flex-1">
            <Input
              label="Company name"
              value={name}
              maxLength={100}
              onChange={(e) => {
                setName(e.target.value);
                setMissing(false);
              }}
              error={missing ? 'Enter your company name' : undefined}
              placeholder="Acme Inc."
            />
          </div>
          <Button
            type="submit"
            className={missing ? 'sm:self-center' : 'sm:self-end'}
            isLoading={create.isPending}
          >
            Create company
          </Button>
        </form>
      ) : (
        <Link to="/billing" className="btn-primary inline-flex items-center text-sm">
          <Crown className="w-4 h-4 mr-2" />
          See plans with a company workspace
        </Link>
      )}
    </section>
  );
}
