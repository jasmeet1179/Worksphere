import { useState } from 'react';

export default function PasswordInput({ name, value, onChange, autoComplete, placeholder }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        name={name}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
        className="h-12 w-full rounded-lg border border-slate-300 px-3.5 pr-16 text-[15px] outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
      />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-sm font-semibold text-indigo-600"
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}