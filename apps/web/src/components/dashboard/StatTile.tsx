interface StatTileProps {
  icon: React.ElementType;
  iconClass: string;
  label: string;
  /** Small print under the value. */
  note?: string;
  valueClass?: string;
  children: React.ReactNode;
}

/** One labelled number in the dashboard's stat rows. */
export default function StatTile({
  icon: Icon,
  iconClass,
  label,
  note,
  valueClass = 'text-xl font-bold text-zinc-100',
  children,
}: StatTileProps) {
  return (
    <div className="p-4 bg-zinc-900/50 border border-zinc-800 rounded-xl">
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${iconClass}`} />
        <span className="text-xs text-zinc-500">{label}</span>
      </div>
      <p className={valueClass}>{children}</p>
      {note && <p className="text-[11px] text-zinc-600 mt-0.5">{note}</p>}
    </div>
  );
}
