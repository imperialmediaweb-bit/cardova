import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { companyApi, type Company, type Member, type PersonInput } from '../../api/company';
import { useStructure } from '../../hooks/useCompany';
import {
  ADMIN_PERMISSIONS,
  ALL_ADMIN_PERMISSIONS,
  canManage,
  COMPANY_WIDE,
  DEFAULT_EMPLOYEE_PERMISSIONS,
  EMPLOYEE_PERMISSIONS,
} from '../../lib/company';
import Button from '../ui/Button';
import FormError from '../ui/FormError';
import Input from '../ui/Input';
import Select from '../ui/Select';

import StartFresh from './StartFresh';

export interface PersonFormValue extends PersonInput {
  email: string;
  cardId?: string | null;
  resetCard?: boolean;
}

interface PersonFormProps {
  company: Company;
  /** The employee being edited; leave out to invite someone. */
  member?: Member;
  saving: boolean;
  /** What the server answered to the last attempt. */
  error?: string | null;
  onSubmit: (value: PersonFormValue) => void;
}

/** Invites a person or edits one: details, role, place in the company and permissions. */
export default function PersonForm({ company, member, saving, error, onSubmit }: PersonFormProps) {
  const { features, me } = company;
  const isOwnerRecord = member?.role === 'owner';
  const [name, setName] = useState(member?.name ?? '');
  const [email, setEmail] = useState('');
  const [jobTitle, setJobTitle] = useState(member?.jobTitle ?? '');
  const [role, setRole] = useState<'admin' | 'employee'>(
    member?.role === 'admin' ? 'admin' : 'employee',
  );
  const [permissions, setPermissions] = useState(
    member?.permissions ?? DEFAULT_EMPLOYEE_PERMISSIONS,
  );
  const [scope, setScope] = useState(member?.scope ?? 'company');
  const [departmentId, setDepartmentId] = useState(member?.department?.id ?? '');
  const [locationId, setLocationId] = useState(member?.location?.id ?? '');
  const [cardChoice, setCardChoice] = useState(canManage(company, 'manage_cards') ? 'new' : '');

  const [resetCard, setResetCard] = useState(true);
  const reusesCard = !!cardChoice && cardChoice !== 'new';

  const { data: structure } = useStructure();
  const { data: cards } = useQuery({
    queryKey: ['company', 'cards'],
    queryFn: companyApi.listCards,
    enabled: !member,
  });
  const freeCards = cards?.filter((card) => !card.member) ?? [];

  const isAdmin = role === 'admin';
  const labels: Record<string, string> = isAdmin ? ADMIN_PERMISSIONS : EMPLOYEE_PERMISSIONS;
  const lockedPermissions = isAdmin && !features.advancedPermissions;

  const changeRole = (next: 'admin' | 'employee') => {
    setRole(next);
    setPermissions(next === 'admin' ? ALL_ADMIN_PERMISSIONS : DEFAULT_EMPLOYEE_PERMISSIONS);
    setScope('company');
  };

  return (
    <form
      className="space-y-4 max-h-[70vh] overflow-y-auto pr-1 -mr-1"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          email: email.trim(),
          name: name.trim(),
          jobTitle: jobTitle.trim(),
          ...(!isOwnerRecord && { role, permissions, scope }),
          departmentId: departmentId || null,
          locationId: locationId || null,
          ...(!member && { cardId: cardChoice || null, ...(reusesCard && { resetCard }) }),
        });
      }}
    >
      {!member && (
        <Input
          label="Email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="colleague@company.com"
        />
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        <Input
          label="Full name"
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          label="Job title"
          maxLength={100}
          value={jobTitle}
          onChange={(e) => setJobTitle(e.target.value)}
        />
      </div>

      {!member && canManage(company, 'manage_cards') && (
        <Select label="Card" value={cardChoice} onChange={(e) => setCardChoice(e.target.value)}>
          <option value="new">Create a new card for them</option>
          {freeCards.map((card) => (
            <option key={card.id} value={card.id}>
              Reuse unassigned card: {card.displayName} (/{card.username})
            </option>
          ))}
          <option value="">No card yet</option>
        </Select>
      )}

      {reusesCard && !member && <StartFresh checked={resetCard} onChange={setResetCard} />}

      {(features.departments || features.locations) && (
        <div className="grid sm:grid-cols-2 gap-4">
          {features.departments && (
            <Select
              label="Department"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              disabled={me.scope === 'department'}
            >
              <option value="">{me.scope === 'department' ? 'Your department' : 'None'}</option>
              {structure?.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          )}
          {features.locations && (
            <Select
              label="Location"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              disabled={me.scope === 'location'}
            >
              <option value="">{me.scope === 'location' ? 'Your location' : 'None'}</option>
              {structure?.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          )}
        </div>
      )}

      {!isOwnerRecord && me.role === 'owner' && (features.multiAdmin || isAdmin) && (
        <Select
          label="Role"
          value={role}
          onChange={(e) => changeRole(e.target.value as 'admin' | 'employee')}
        >
          <option value="employee">Employee: manages their own card</option>
          <option value="admin">Administrator: helps manage the company</option>
        </Select>
      )}

      {isAdmin && features.advancedPermissions && (
        <Select
          label="Manages"
          value={scope}
          onChange={(e) => setScope(e.target.value as typeof scope)}
        >
          <option value="company">The whole company</option>
          <option value="department">Only their department</option>
          <option value="location">Only their location</option>
        </Select>
      )}

      {!isOwnerRecord && (
        <fieldset disabled={lockedPermissions}>
          <legend className="text-sm font-medium text-zinc-300 mb-2">Permissions</legend>
          <div className="space-y-2">
            {Object.entries(labels)
              .filter(([key]) => !(isAdmin && scope !== 'company' && COMPANY_WIDE.includes(key)))
              .map(([key, label]) => (
                <label key={key} className="flex items-center gap-3 text-sm text-zinc-300">
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-amber-500"
                    checked={permissions.includes(key)}
                    onChange={(e) =>
                      setPermissions((current) =>
                        e.target.checked ? [...current, key] : current.filter((p) => p !== key),
                      )
                    }
                  />
                  {label}
                </label>
              ))}
          </div>
          {lockedPermissions && (
            <p className="text-xs text-zinc-500 mt-2">
              Choosing what an administrator can do needs a plan with advanced permissions.
            </p>
          )}
        </fieldset>
      )}

      <FormError message={error} />

      <Button type="submit" className="w-full" isLoading={saving}>
        {member ? 'Save changes' : 'Send invitation'}
      </Button>
    </form>
  );
}
