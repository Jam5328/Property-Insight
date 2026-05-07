import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle, Info, TrendingUp, XCircle } from "lucide-react";

interface Recommendation {
  type: "positive" | "warning" | "risk" | "opportunity" | "info";
  title: string;
  detail: string;
  metric?: string | null;
  metricValue?: string | null;
}

const TYPE_CONFIG = {
  positive: {
    icon: CheckCircle,
    border: "border-l-emerald-500",
    bg: "bg-emerald-50 dark:bg-emerald-950/30",
    icon_class: "text-emerald-600 dark:text-emerald-400",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300",
  },
  warning: {
    icon: AlertTriangle,
    border: "border-l-amber-500",
    bg: "bg-amber-50 dark:bg-amber-950/30",
    icon_class: "text-amber-600 dark:text-amber-400",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
  },
  risk: {
    icon: XCircle,
    border: "border-l-red-500",
    bg: "bg-red-50 dark:bg-red-950/30",
    icon_class: "text-red-600 dark:text-red-400",
    badge: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300",
  },
  opportunity: {
    icon: TrendingUp,
    border: "border-l-blue-500",
    bg: "bg-blue-50 dark:bg-blue-950/30",
    icon_class: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300",
  },
  info: {
    icon: Info,
    border: "border-l-slate-400",
    bg: "bg-slate-50 dark:bg-slate-900/30",
    icon_class: "text-slate-500 dark:text-slate-400",
    badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
};

interface RecommendationCardProps {
  recommendation: Recommendation;
  "data-testid"?: string;
}

export function RecommendationCard({ recommendation: r, "data-testid": testId }: RecommendationCardProps) {
  const config = TYPE_CONFIG[r.type];
  const Icon = config.icon;

  return (
    <div
      data-testid={testId}
      className={cn("rounded-lg border border-l-4 p-4", config.border, config.bg)}
    >
      <div className="flex items-start gap-3">
        <Icon className={cn("h-4 w-4 mt-0.5 shrink-0", config.icon_class)} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-foreground">{r.title}</p>
            {r.metric && r.metricValue && (
              <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium", config.badge)}>
                {r.metric}: {r.metricValue}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{r.detail}</p>
        </div>
      </div>
    </div>
  );
}
