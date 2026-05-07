import { cn } from "@/lib/utils";

interface ScoreBadgeProps {
  grade: string;
  score?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  "data-testid"?: string;
}

const GRADE_COLORS: Record<string, string> = {
  "A+": "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700",
  A: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700",
  "B+": "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-700",
  B: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-700",
  "C+": "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700",
  C: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700",
  D: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-700",
  F: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-700",
};

export function ScoreBadge({ grade, score, size = "md", className, "data-testid": testId }: ScoreBadgeProps) {
  const colorClass = GRADE_COLORS[grade] ?? GRADE_COLORS["F"]!;
  const sizeClass = size === "sm" ? "text-xs px-1.5 py-0.5" : size === "lg" ? "text-lg px-3 py-1.5 font-bold" : "text-sm px-2 py-0.5";

  return (
    <span
      data-testid={testId}
      className={cn("inline-flex items-center gap-1 rounded border font-semibold", colorClass, sizeClass, className)}
    >
      {grade}
      {score !== undefined && <span className="opacity-70 font-normal">· {Math.round(score)}</span>}
    </span>
  );
}
