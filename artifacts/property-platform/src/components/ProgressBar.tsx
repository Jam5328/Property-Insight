import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showValue?: boolean;
  colorFn?: (value: number) => string;
  className?: string;
}

function defaultColor(value: number): string {
  if (value >= 75) return "bg-emerald-500";
  if (value >= 55) return "bg-blue-500";
  if (value >= 40) return "bg-amber-500";
  return "bg-red-500";
}

export function ProgressBar({
  value,
  max = 100,
  label,
  showValue = true,
  colorFn = defaultColor,
  className,
}: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div className={cn("space-y-1", className)}>
      {label && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{label}</span>
          {showValue && <span className="font-medium tabular-nums">{Math.round(value)}</span>}
        </div>
      )}
      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", colorFn(value))}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
