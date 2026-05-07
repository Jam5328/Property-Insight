import { useListSavedScenarios, getListSavedScenariosQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { GitBranch, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

const fmt = (n: number) => `£${Math.round(n).toLocaleString()}`;
const fmtK = (n: number) => `£${Math.round(n / 1000)}k`;
const pct = (n: number) => `${n.toFixed(2)}%`;

const VIABILITY_COLORS: Record<string, string> = {
  excellent: "text-emerald-600 dark:text-emerald-400",
  good: "text-blue-600 dark:text-blue-400",
  marginal: "text-amber-600 dark:text-amber-400",
  poor: "text-orange-600 dark:text-orange-400",
  "non-viable": "text-red-600 dark:text-red-400",
};

export default function Scenarios() {
  const { data: saved, isLoading } = useListSavedScenarios(
    {},
    { query: { queryKey: getListSavedScenariosQueryKey({}) } },
  );

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-56 rounded-lg" />)}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground" data-testid="heading-scenarios">Scenario Planner</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Saved scenarios and stress-test comparisons across your properties
        </p>
      </div>

      {/* How it works */}
      <div className="rounded-lg border border-border bg-muted/30 p-4">
        <p className="text-sm font-medium text-foreground mb-1">How scenarios work</p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          When you run a property analysis, three scenarios are automatically modelled — Optimistic (rent +5%, rate -0.5%, 1 void week, 5% appreciation), Realistic (rent +2%, no rate change, 2 void weeks, 3.2% appreciation), and a Stress Test (rent -8%, rate +2.5%, 8 void weeks, 0.5% appreciation). Save a scenario from the analyser to track it here.
        </p>
      </div>

      {!saved || saved.length === 0 ? (
        <EmptyScenarios />
      ) : (
        <div className="space-y-4">
          {saved.map((scenario: any) => (
            <ScenarioCard key={scenario.id} scenario={scenario} />
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyScenarios() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="rounded-full bg-muted p-4 mb-4">
        <GitBranch className="h-8 w-8 text-muted-foreground" />
      </div>
      <h2 className="text-base font-semibold">No saved scenarios</h2>
      <p className="text-sm text-muted-foreground mt-1 max-w-xs">
        Run a property analysis and the three scenarios (optimistic, realistic, stress test) will appear here once saved.
      </p>
      <Link href="/analyse">
        <Button size="sm" className="mt-5" data-testid="button-go-analyse">
          Analyse a Property
        </Button>
      </Link>
    </div>
  );
}

function ScenarioCard({ scenario }: { scenario: any }) {
  const result = scenario.result;
  const input = scenario.input;

  const scenarios = result
    ? [
        { key: "optimistic", label: "Optimistic", data: result.optimistic },
        { key: "realistic", label: "Realistic", data: result.realistic },
        { key: "pessimistic", label: "Stress Test", data: result.pessimistic },
      ]
    : [];

  return (
    <div className="rounded-lg border border-border bg-card p-5" data-testid={`card-scenario-${scenario.id}`}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-sm font-semibold text-foreground">{scenario.name}</p>
          {input?.purchasePrice && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {fmt(input.purchasePrice)} · {input.deposit ? `£${Math.round(input.deposit / 1000)}k deposit` : ""} · {input.mortgageRate}% rate
            </p>
          )}
        </div>
        <span className="text-xs text-muted-foreground">
          {new Date(scenario.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
        </span>
      </div>

      {scenarios.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {scenarios.map(({ key, label, data }) => (
            <div
              key={key}
              data-testid={`scenario-${key}-${scenario.id}`}
              className={`rounded-lg border p-3 ${
                key === "pessimistic"
                  ? "border-red-200 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/20"
                  : key === "optimistic"
                    ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                    : "border-blue-200 bg-blue-50/50 dark:border-blue-900/50 dark:bg-blue-950/20"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold">{label}</p>
                {data?.viabilityRating && (
                  <span className={`text-[10px] font-medium ${VIABILITY_COLORS[data.viabilityRating] ?? ""}`}>
                    {data.viabilityRating}
                  </span>
                )}
              </div>
              <div className="space-y-1.5 text-xs">
                <ScRow label="Cash Flow/mo" value={data?.outputs?.monthlyCashFlow != null ? fmt(data.outputs.monthlyCashFlow) : "—"} positive={data?.outputs?.monthlyCashFlow >= 0} />
                <ScRow label="Net Yield" value={data?.outputs?.netYield != null ? pct(data.outputs.netYield) : "—"} />
                <ScRow label="CoC Return" value={data?.outputs?.cashOnCashReturn != null ? pct(data.outputs.cashOnCashReturn) : "—"} />
                <ScRow label="Equity (5yr)" value={data?.outputs?.equityAfter5yr != null ? fmtK(data.outputs.equityAfter5yr) : "—"} />
              </div>
              {data?.assumptions && (
                <div className="border-t border-current/10 pt-1.5 mt-1.5 text-[10px] text-muted-foreground space-y-0.5">
                  <p>Rent: {data.assumptions.rentChange > 0 ? "+" : ""}{data.assumptions.rentChange}% · Rate: {data.assumptions.interestRateChange > 0 ? "+" : ""}{data.assumptions.interestRateChange}%</p>
                  <p>Void: {data.assumptions.voidWeeks}w · Appreciation: {data.assumptions.appreciationRate}% p.a.</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {scenarios.length === 0 && (
        <p className="text-sm text-muted-foreground">No scenario data available</p>
      )}
    </div>
  );
}

function ScRow({ label, value, positive }: { label: string; value: string; positive?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-medium tabular-nums ${positive === true ? "yield-positive" : positive === false ? "yield-negative" : ""}`}>
        {value}
      </span>
    </div>
  );
}
