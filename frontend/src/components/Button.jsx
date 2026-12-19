import { Loader2 } from "lucide-react";

export default function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  ...props
}) {
  const sizeClass = size === "sm" ? "btn-sm" : "";
  return (
    <button
      className={`btn btn-${variant} ${sizeClass} ${className}`.trim()}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <Loader2 size={15} className="btn-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
