import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import Button from '../ui/Button';
import Input from '../ui/Input';

interface CreateTeamProps {
  canCreate: boolean;
  name: string;
  onNameChange: (name: string) => void;
  onCreate: (name: string) => void;
  creating: boolean;
}

/** Form that starts a new team; other plans see how to unlock it. */
export default function CreateTeam({
  canCreate,
  name,
  onNameChange,
  onCreate,
  creating,
}: CreateTeamProps) {
  return (
    <section className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-xl">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-brass-500/10 flex items-center justify-center">
          <Users className="w-5 h-5 text-brass-400" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-zinc-100">Create a team</h2>
          <p className="text-xs text-zinc-500">
            Invite up to 5 people. Each member keeps their own account and cards.
          </p>
        </div>
      </div>

      {canCreate ? (
        <form
          className="flex flex-col sm:flex-row gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onCreate(name.trim());
          }}
        >
          <div className="flex-1">
            <Input
              label="Team name"
              value={name}
              maxLength={100}
              placeholder="Acme Sales"
              onChange={(e) => onNameChange(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            className="sm:self-end"
            isLoading={creating}
            disabled={!name.trim()}
          >
            Create team
          </Button>
        </form>
      ) : (
        <p className="text-sm text-zinc-400">
          Your plan does not include teams.{' '}
          <Link to="/billing" className="text-brass-400 hover:text-brass-300">
            Upgrade to create one
          </Link>
          . You can still join a team when someone invites you.
        </p>
      )}
    </section>
  );
}
