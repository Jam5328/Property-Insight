import { Link } from "wouter";
import { useGetPortfolioSummary, useListProperties, getGetPortfolioSummaryQueryKey } from "@workspace/api-client-react";
import { MetricCard } from "@/components/MetricCard";
import { ScoreBadge } from "@/components/ScoreBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Plus, ArrowRight, TrendingUp, Building2 } from "lucide-react";

const fmt = (n: number) =>
  n >= 1_000_000
    ? `£${(n / 1_000_000).toFixed(2)}m`
    : n >= 1_000
      ? `£${(n / 1_000).toFixed(0)}k`
      : `£${n.toFixed(0)}`;

const fmtYield = (n: number) => `${n.toFixed(2)}%`;

function SummarySkeletons() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="rounded-lg border border-border bg-card p-4 space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { data: summary, isLoading } = useGetPortfolioSummary({
    query: { queryKey: getGetPortfolioSummaryQueryKey() },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-9 w-32" />
        </div>
        <SummarySkeletons />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-lg" />
          <Skeleton className="h-72 rounded-lg" />
        </div>
      </div>
    );
  }

  const hasProperties = summary && summary.totalProperties > 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground" data-testid="heading-portfolio">Portfolio Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {hasProperties ? `${summary.totalProperties} properties tracked` : "No properties yet"}
          </p>
        </div>
        <Link href="/analyse">
          <Button size="sm" data-testid="button-analyse-new">
            <Plus className="h-4 w-4 mr-1.5" />
            Analyse Property
          </Button>
        </Link>
      </div>

      {!hasProperties ? (
        <EmptyState />
      ) : (
        <>
          {/* Summary metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard
              label="Portfolio Value"
              value={fmt(summary.totalValue)}
              data-testid="metric-portfolio-value"
            />
            <MetricCard
              label="Monthly Income"
              value={fmt(summary.monthlyRentalIncome)}
              sub="gross rental income"
              data-testid="metric-monthly-income"
            />
            <MetricCard
              label="Average Yield"
              value={fmtYield(summary.averageYield)}
              trend={summary.averageYield >= 5 ? "up" : summary.averageYield >= 4 ? "neutral" : "down"}
              trendValue={summary.averageYield >= 5 ? "Above average" : summary.averageYield >= 4 ? "Average" : "Below average"}
              data-testid="metric-average-yield"
            />
            <MetricCard
              label="Average Score"
              value={`${summary.averageScore.toFixed(0)}/100`}
              data-testid="metric-average-score"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Yield Distribution Chart */}
            <div className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-foreground">Yield Distribution</h2>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={summary.yieldDistribution} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
                  <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6 }}
                    formatter={(v: number) => [v, "Properties"]}
                  />
                  <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                    {summary.yieldDistribution.map((_: any, i: number) => (
                      <Cell key={i} fill={`hsl(213 94% ${52 + i * 4}%)`} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Top performers */}
            <div className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-foreground">Top Performers</h2>
                <Link href="/properties">
                  <span className="text-xs text-primary flex items-center gap-1 hover:underline cursor-pointer" data-testid="link-all-properties">
                    View all <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              </div>
              <div className="space-y-2">
                {summary.topPerformers.map((p: any) => (
                  <Link key={p.id} href={`/properties/${p.id}`}>
                    <span
                      data-testid={`row-property-${p.id}`}
                      className="flex cursor-pointer items-center gap-3 rounded-md p-2 hover:bg-muted transition-colors"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded bg-primary/10">
                        <Building2 className="h-4 w-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{p.address}</p>
                        <p className="text-xs text-muted-foreground">{p.postcode} · {p.propertyType}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-medium tabular-nums text-foreground">
                          {p.grossYield != null ? `${Number(p.grossYield).toFixed(1)}%` : "—"}
                        </span>
                        {p.investmentScore != null && (
                          <ScoreBadge
                            grade={gradeFromScore(p.investmentScore)}
                            score={p.investmentScore}
                            size="sm"
                          />
                        )}
                      </div>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="rounded-full bg-muted p-4 mb-4">
        <Building2 className="h-8 w-8 text-muted-foreground" />
      </div>
      <h2 className="text-lg font-semibold text-foreground">No properties yet</h2>
      <p className="text-sm text-muted-foreground mt-1 max-w-xs">
        Run your first property analysis to start building your portfolio intelligence.
      </p>
      <Link href="/analyse">
        <Button className="mt-6" data-testid="button-start-analysing">
          <Plus className="h-4 w-4 mr-1.5" />
          Analyse Your First Property
        </Button>
      </Link>
    </div>
  );
}

function gradeFromScore(score: number): string {
  if (score >= 90) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B+";
  if (score >= 60) return "B";
  if (score >= 50) return "C+";
  if (score >= 40) return "C";
  if (score >= 30) return "D";
  return "F";
}
