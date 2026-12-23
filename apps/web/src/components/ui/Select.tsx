import React, { useId } from 'react';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
}

/** Drop-down styled like Input. */
export default function Select({ label, className = '', children, ...props }: SelectProps) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-300">
        {label}
      </label>
      <select
        id={id}
        className={`w-full px-4 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-2 focus:ring-brass-500 focus:border-transparent transition-colors disabled:opacity-60 ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
