interface ModalTabsProps<T extends string> {
  tabs: { id: T; label: string; icon: React.ElementType }[];
  value: T;
  onChange: (id: T) => void;
}

/** Two-way switch at the top of the AI modals. */
export default function ModalTabs<T extends string>({ tabs, value, onChange }: ModalTabsProps<T>) {
  return (
    <div className="flex gap-1 p-1 bg-zinc-800 rounded-lg">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          className={`flex items-center gap-1.5 flex-1 justify-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${
            value === id ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-400 hover:text-zinc-300'
          }`}
        >
          <Icon className="w-3.5 h-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
}
