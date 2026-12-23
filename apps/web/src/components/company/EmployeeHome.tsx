import { Link } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { companyApi, type Company } from '../../api/company';
import { useCompanyAction } from '../../hooks/useCompany';
import { EMPLOYEE_PERMISSIONS } from '../../lib/company';
import Button from '../ui/Button';
import Section from './Section';

/** What an employee sees: their company and what they may do. No coworker data. */
export default function EmployeeHome({ company }: { company: Company }) {
  const leave = useCompanyAction({ run: companyApi.leave, success: 'You left the company' });
  const allowed = Object.entries(EMPLOYEE_PERMISSIONS).filter(([key]) =>
    company.me.permissions.includes(key),
  );

  return (
    <Section
      title={`You work at ${company.name}`}
      hint={`Managed by ${company.ownerName}`}
      action={
        <Button
          variant="secondary"
          size="sm"
          isLoading={leave.isPending}
          onClick={() => {
            if (window.confirm(`Leave ${company.name}? You will lose access to its cards.`))
              leave.mutate();
          }}
        >
          <LogOut className="w-4 h-4 mr-2" />
          Leave company
        </Button>
      }
    >
      <p className="text-sm text-zinc-400">
        Cards your company assigned to you are in your{' '}
        <Link to="/dashboard" className="text-brass-400 hover:text-brass-300 underline">
          dashboard
        </Link>
        .
      </p>
      {allowed.length > 0 && company.me.role === 'employee' && (
        <>
          <p className="mt-4 mb-2 text-sm font-medium text-zinc-300">On those cards you can:</p>
          <ul className="space-y-1 text-sm text-zinc-400 list-disc pl-5">
            {allowed.map(([key, label]) => (
              <li key={key}>{label.replace(/\btheir\b/g, 'your')}</li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}
