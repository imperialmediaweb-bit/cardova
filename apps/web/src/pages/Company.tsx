import { Helmet } from 'react-helmet-async';
import { Link, useSearchParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { companyApi, type Company as CompanyData } from '../api/company';
import CardsTab from '../components/company/CardsTab';
import CreateCompany from '../components/company/CreateCompany';
import EmployeeHome from '../components/company/EmployeeHome';
import EmployeesTab from '../components/company/EmployeesTab';
import LeadsTab from '../components/company/LeadsTab';
import MyInvites from '../components/company/MyInvites';
import OverviewTab from '../components/company/OverviewTab';
import SettingsTab from '../components/company/SettingsTab';
import StructureTab from '../components/company/StructureTab';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import { useCompany, useCompanyAction } from '../hooks/useCompany';
import { AdminPermission, canManage } from '../lib/company';

const TABS: {
  id: string;
  label: string;
  needs?: AdminPermission;
  Panel: React.ComponentType<{ company: CompanyData }>;
}[] = [
  { id: 'overview', label: 'Overview', Panel: OverviewTab },
  { id: 'employees', label: 'Employees', Panel: EmployeesTab },
  { id: 'cards', label: 'Cards', Panel: CardsTab },
  { id: 'leads', label: 'Leads', needs: 'manage_leads', Panel: LeadsTab },
  { id: 'structure', label: 'Structure', needs: 'manage_structure', Panel: StructureTab },
  { id: 'settings', label: 'Branding', needs: 'manage_branding', Panel: SettingsTab },
];

/** On phones the row scrolls; keep the open tab in sight. */
const showInRow = (button: HTMLButtonElement | null) => {
  const row = button?.parentElement;
  if (button && row) row.scrollLeft = button.offsetLeft - row.offsetLeft - 16;
};

function Workspace({ company }: { company: CompanyData }) {
  // The tab lives in the address, so going back from a card returns to the same place.
  const [params, setParams] = useSearchParams();
  const tabs = TABS.filter((tab) => !tab.needs || canManage(company, tab.needs));
  const current = tabs.find((tab) => tab.id === params.get('tab')) ?? tabs[0];

  return (
    <>
      <div className="flex gap-1 p-1 bg-zinc-900 rounded-xl w-fit max-w-full overflow-x-auto mb-6 border border-zinc-800">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={tab.id === current.id}
            ref={tab.id === current.id ? showInRow : undefined}
            onClick={() => setParams({ tab: tab.id }, { replace: true })}
            className={`flex-shrink-0 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              tab.id === current.id
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <current.Panel company={company} />
    </>
  );
}

function Locked({ company }: { company: CompanyData }) {
  const isOwner = company.me.role === 'owner';
  return (
    <section className="p-6 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-sm text-amber-200">
      {company.suspended ? (
        <p>This company is suspended and its cards are offline. Please contact support.</p>
      ) : isOwner ? (
        <p>
          Your plan no longer includes a company workspace. Your employees and cards are kept.{' '}
          <Link to="/billing" className="underline">
            Upgrade to open it again
          </Link>
          .
        </p>
      ) : (
        <p>This workspace is paused. Please contact {company.ownerName}.</p>
      )}
    </section>
  );
}

export default function Company() {
  const { data: company, isLoading, isError } = useCompany();
  const remove = useCompanyAction({ run: companyApi.delete, success: 'Company deleted' });
  const isOpen = company && company.planActive && !company.suspended;

  return (
    <>
      <Helmet>
        <title>Company — Cardova</title>
      </Helmet>
      <Navbar />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6">
          <h1 className="font-board text-3xl font-bold uppercase tracking-[0.06em] text-zinc-100 break-words">
            {company?.name ?? 'Company'}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {company ? 'Your private company workspace' : "Your colleagues' cards in one place"}
          </p>
        </div>

        {isLoading && <Spinner size="lg" className="py-16" />}
        {isError && (
          <p className="text-sm text-zinc-400">Could not load your company. Please try again.</p>
        )}
        {company === null && (
          <div className="space-y-6">
            <MyInvites />
            <CreateCompany />
          </div>
        )}
        {company && !isOpen && <Locked company={company} />}
        {company &&
          isOpen &&
          (company.me.isManager ? (
            <Workspace key={company.id} company={company} />
          ) : (
            <EmployeeHome company={company} />
          ))}

        {company?.me.role === 'owner' && (
          <div className="mt-10 pt-6 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-500 max-w-md">
              Deleting the company removes its employees. Its cards stay in your account and those
              of your employees go offline.
            </p>
            <Button
              variant="danger"
              size="sm"
              isLoading={remove.isPending}
              onClick={() => {
                if (window.confirm(`Delete ${company.name}? This cannot be undone.`))
                  remove.mutate();
              }}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete company
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
