import { cn } from "@/lib/utils";

interface MetricCardProps {
  label: string;
  value: string | number;
  sub?: string;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
  className?: string;
  valueClassName?: string;
  "data-testid"?: string;
}

export function MetricCard({
  label,
  value,
  sub,
  trend,
  trendValue,
  className,
  valueClassName,
  "data-testid": testId,
}: MetricCardProps) {
  return (
    <div
      data-testid={testId}
      className={cn("rounded-lg border border-border bg-card p-4", className)}
    >
      <p className="stat-label">{label}</p>
      <p className={cn("stat-value mt-1", valueClassName)}>{value}</p>
      {(sub || trendValue) && (
        <p
          className={cn(
            "mt-1 text-xs",
            trend === "up" && "yield-positive",
            trend === "down" && "yield-negative",
            trend === "neutral" && "text-muted-foreground",
            !trend && "text-muted-foreground",
          )}
        >
          {trendValue ?? sub}
        </p>
      )}
    </div>
  );
}
