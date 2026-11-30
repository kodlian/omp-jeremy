import { cn } from "../utils.js"

// A quarter arc turning on a faint ring, like the cmux sidebar's spinner.
function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg
      data-slot="spinner"
      role="status"
      aria-label="Loading"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      className={cn("size-4 animate-spin [animation-duration:1s]", className)}
      {...props}
    >
      <circle cx="12" cy="12" r="8.5" opacity="0.25" />
      <circle cx="12" cy="12" r="8.5" strokeLinecap="round" strokeDasharray="13.35 53.41" transform="rotate(-90 12 12)" />
    </svg>
  )
}

export { Spinner }
