export default function Button({
  children,
  type = "button",
  variant = "primary",
  disabled = false,
  className = "",
  ...props
}) {
  const base =
    "focus-ring inline-flex items-center justify-center rounded-md px-4 py-2 font-bold uppercase tracking-wide transition-all duration-200";

  const variants = {
    primary: "bg-brandOrange text-black hover:brightness-95",
    outline: "border border-black bg-transparent text-black hover:bg-black hover:text-white",
    lightOutline: "border border-white/70 bg-transparent text-white hover:bg-white hover:text-black",
    green: "bg-[#35a535] text-white hover:bg-[#2d8d2d]",
    ghost: "bg-white/10 text-white hover:bg-white/20",
  };

  const disabledClasses = disabled ? "cursor-not-allowed opacity-60" : "";

  return (
    <button type={type} className={`${base} ${variants[variant]} ${disabledClasses} ${className}`} disabled={disabled} {...props}>
      {children}
    </button>
  );
}
