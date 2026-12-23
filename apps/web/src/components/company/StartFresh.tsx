interface StartFreshProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** Whether the next person starts with an empty card or keeps what is on it. */
export default function StartFresh({ checked, onChange }: StartFreshProps) {
  return (
    <label className="flex items-start gap-3 text-sm text-zinc-300">
      <input
        type="checkbox"
        className="mt-0.5 w-4 h-4 accent-amber-500"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        Start fresh for this person
        <span className="block text-xs text-zinc-500">
          Clears the previous photo, bio, links and contact details. The card keeps its address and
          QR code. Its leads stay with the company and with the card.
        </span>
      </span>
    </label>
  );
}
