export default function Input({ label, id, className = "", ...props }) {
  return (
    <div className="space-y-2">
      {label ? (
        <label htmlFor={id} className="block text-xs font-bold uppercase tracking-wide text-white/90">
          {label}
        </label>
      ) : null}
      <input
        id={id}
        className={`focus-ring w-full rounded-sm border border-white/10 bg-white px-3 py-2 text-sm text-black placeholder:text-black/60 ${className}`}
        {...props}
      />
    </div>
  );
}
