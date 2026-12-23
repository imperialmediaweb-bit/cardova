import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { companyApi, type Company } from '../../api/company';
import { useCompanyAction, useStructure } from '../../hooks/useCompany';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Modal from '../ui/Modal';
import Section, { EmptyNote } from './Section';

interface Item {
  id: string;
  name: string;
  address?: string;
  members: number;
}

interface ListProps {
  title: string;
  /** Used in buttons and messages, e.g. "department". */
  noun: string;
  included: boolean;
  items: Item[] | undefined;
  withAddress?: boolean;
  save: (item: { id?: string; name: string; address: string }) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
}

function StructureList({ title, noun, included, items, withAddress, save, remove }: ListProps) {
  const [editing, setEditing] = useState<{ id?: string; name: string; address: string } | null>(
    null,
  );
  const saveAction = useCompanyAction({
    run: save,
    success: 'Saved',
    onDone: () => setEditing(null),
  });
  const removeAction = useCompanyAction({ run: remove, success: `Deleted` });

  if (!included) {
    return (
      <Section title={title}>
        <EmptyNote>
          Your plan does not include {title.toLowerCase()}.{' '}
          <Link to="/billing" className="text-brass-400 underline">
            See plans
          </Link>
        </EmptyNote>
      </Section>
    );
  }
  return (
    <Section
      title={title}
      action={
        <Button size="sm" onClick={() => setEditing({ name: '', address: '' })}>
          <Plus className="w-4 h-4 mr-2" />
          Add {noun}
        </Button>
      }
    >
      {items?.length === 0 && <EmptyNote>Nothing here yet.</EmptyNote>}
      <ul className="divide-y divide-zinc-800">
        {items?.map((item) => (
          <li key={item.id} className="py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-zinc-200">{item.name}</p>
              <p className="text-xs text-zinc-500">
                {item.members} {item.members === 1 ? 'person' : 'people'}
                {item.address && ` · ${item.address}`}
              </p>
            </div>
            <div className="flex flex-shrink-0">
              <button
                type="button"
                aria-label={`Edit ${item.name}`}
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800"
                onClick={() =>
                  setEditing({ id: item.id, name: item.name, address: item.address ?? '' })
                }
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${item.name}`}
                className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-zinc-800"
                onClick={() => {
                  if (window.confirm(`Delete ${item.name}? Its people stay in the company.`))
                    removeAction.mutate(item.id);
                }}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Modal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit ${noun}` : `Add ${noun}`}
      >
        {editing && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveAction.mutate(editing);
            }}
          >
            <Input
              label="Name"
              required
              maxLength={80}
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
            {withAddress && (
              <Input
                label="Address"
                maxLength={200}
                value={editing.address}
                onChange={(e) => setEditing({ ...editing, address: e.target.value })}
              />
            )}
            <Button type="submit" className="w-full" isLoading={saveAction.isPending}>
              Save
            </Button>
          </form>
        )}
      </Modal>
    </Section>
  );
}

/** Departments and business locations. */
export default function StructureTab({ company }: { company: Company }) {
  const { data } = useStructure();
  return (
    <div className="grid lg:grid-cols-2 gap-6 items-start">
      <StructureList
        title="Departments"
        noun="department"
        included={company.features.departments}
        items={data?.departments}
        save={({ id, name }) =>
          id ? companyApi.renameDepartment(id, name) : companyApi.createDepartment(name)
        }
        remove={companyApi.deleteDepartment}
      />
      <StructureList
        title="Locations"
        noun="location"
        included={company.features.locations}
        items={data?.locations}
        withAddress
        save={({ id, name, address }) =>
          id
            ? companyApi.updateLocation(id, name, address)
            : companyApi.createLocation(name, address)
        }
        remove={companyApi.deleteLocation}
      />
    </div>
  );
}
