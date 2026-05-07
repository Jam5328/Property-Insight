import { useParams, Link } from "wouter";
import { useGetProperty, getGetPropertyQueryKey } from "@workspace/api-client-react";
import { MetricCard } from "@/components/MetricCard";
import { ScoreBadge } from "@/components/ScoreBadge";
import { ProgressBar } from "@/components/ProgressBar";
import { RecommendationCard } from "@/components/RecommendationCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Building2, MapPin } from "lucide-react";

const fmt = (n: number) =>
  n >= 1_000_000 ? `£${(n / 1_000_000).toFixed(2)}m` : `£${Math.round(n).toLocaleString()}`;
const pct = (n: number) => `${n.toFixed(2)}%`;
const fmtK = (n: number) => `£${Math.round(n / 1000)}k`;

export default function PropertyDetail() {
  const params = useParams<{ id: string }>();
  const id = parseInt(params.id ?? "0", 10);

  const { data, isLoading } = useGetProperty(id, {
    query: { enabled: !!id, queryKey: getGetPropertyQueryKey(id) },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-5">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
        </div>
        <Skeleton className="h-80 rounded-lg" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 text-center py-24">
        <p className="text-muted-foreground">Property not found</p>
        <Link href="/properties">
          <Button variant="outline" size="sm" className="mt-4">Back to Properties</Button>
        </Link>
      </div>
    );
  }

  const { property, analysis } = data as any;
  const financial = analysis?.financial;
  const scoring = analysis?.scoring;
  const comparables = analysis?.comparables;
  const epc = analysis?.epc;
  const postcodeAnalytics = analysis?.postcodeAnalytics;
  const scenarios = analysis?.scenarios;
  const recs = analysis?.recommendations ?? [];

  const grade = scoring?.grade ?? (property.investmentScore ? gradeFromScore(property.investmentScore) : null);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <Link href="/properties">
          <span className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-3" data-testid="link-back">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Properties
          </span>
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-foreground" data-testid="heading-property-detail">{property.address}</h1>
            <div className="flex items-center gap-1.5 mt-1 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" />
              {property.postcode} · {property.bedrooms} bed · {property.propertyType}
              {property.tenure && ` · ${property.tenure}`}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {grade && (
              <ScoreBadge
                grade={grade}
                score={property.investmentScore ?? undefined}
                size="lg"
                data-testid="badge-property-grade"
              />
            )}
            <Link href="/analyse">
              <Button size="sm" variant="outline" data-testid="button-re-analyse">Re-analyse</Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricCard label="Purchase Price" value={fmt(property.purchasePrice)} data-testid="metric-purchase-price" />
        <MetricCard
          label="Gross Yield"
          value={property.grossYield != null ? pct(Number(property.grossYield)) : "—"}
          trend={property.grossYield >= 5.5 ? "up" : property.grossYield >= 4 ? "neutral" : "down"}
          data-testid="metric-gross-yield"
        />
        <MetricCard
          label="Net Yield"
          value={property.netYield != null ? pct(Number(property.netYield)) : "—"}
          data-testid="metric-net-yield"
        />
        <MetricCard
          label="Monthly Rent"
          value={property.estimatedRent != null ? fmt(Number(property.estimatedRent)) : "—"}
          data-testid="metric-monthly-rent"
        />
      </div>

      {!analysis && (
        <div className="rounded-lg border border-border bg-muted/30 p-6 text-center">
          <Building2 className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm font-medium text-foreground">No analysis data yet</p>
          <p className="text-xs text-muted-foreground mt-1">Run an analysis from the Analyser page and save it to this property to see full details.</p>
          <Link href="/analyse">
            <Button size="sm" className="mt-4" data-testid="button-go-analyse">Run Analysis</Button>
          </Link>
        </div>
      )}

      {financial && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Financial breakdown */}
          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-foreground">Financial Breakdown</h2>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Acquisition</p>
              <div className="space-y-1.5 text-sm">
                <Row label="Purchase Price" value={fmt(financial.purchasePrice)} />
                <Row label="Stamp Duty (SDLT)" value={fmt(financial.stampDuty)} dimValue />
                <Row label="Total Acquisition" value={fmt(financial.totalAcquisitionCost)} bold />
                <Row label="Deposit" value={fmt(financial.deposit)} />
                <Row label="Loan Amount" value={fmt(financial.loanAmount)} />
                <Row label="LTV" value={pct(financial.ltv)} dimValue />
              </div>
            </div>
            <div className="border-t border-border pt-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Annual P&L</p>
              <div className="space-y-1.5 text-sm">
                <Row label="Gross Annual Rent" value={fmt(financial.annualRent)} />
                <Row label="Mortgage" value={`-${fmt(financial.annualMortgageCost)}`} dimValue />
                <Row label="Maintenance" value={`-${fmt(financial.annualMaintenanceCost)}`} dimValue />
                <Row label="Management" value={`-${fmt(financial.annualManagementFee)}`} dimValue />
                <Row label="Insurance + Voids" value={`-${fmt(financial.annualInsurance + financial.annualVoidCost)}`} dimValue />
                <div className="border-t border-border pt-1.5 mt-1.5">
                  <Row label="Net Annual Income" value={fmt(financial.netAnnualIncome)} bold className={financial.netAnnualIncome >= 0 ? "yield-positive" : "yield-negative"} />
                </div>
              </div>
            </div>
            <div className="border-t border-border pt-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Returns</p>
              <div className="space-y-1.5 text-sm">
                <Row label="Cash-on-Cash Return" value={pct(financial.cashOnCashReturn)} />
                <Row label="Break-Even Occupancy" value={pct(financial.breakEvenOccupancy)} />
                <Row label="Payback Period" value={financial.paybackPeriodYears < 999 ? `${Math.round(financial.paybackPeriodYears)} years` : "N/A"} />
                <Row label="Equity (5yr)" value={fmtK(financial.equityAfter5Years)} />
                <Row label="Equity (10yr)" value={fmtK(financial.equityAfter10Years)} />
              </div>
            </div>
          </div>

          {/* Score */}
          {scoring && (
            <div className="rounded-lg border border-border bg-card p-5 space-y-4">
              <h2 className="text-sm font-semibold text-foreground">Investment Score</h2>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-md bg-muted/50 p-2">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Investment</p>
                  <p className="text-lg font-semibold tabular-nums">{Math.round(scoring.investmentScore)}</p>
                </div>
                <div className="rounded-md bg-muted/50 p-2">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Opportunity</p>
                  <p className="text-lg font-semibold tabular-nums">{Math.round(scoring.opportunityScore)}</p>
                </div>
                <div className="rounded-md bg-muted/50 p-2">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Risk</p>
                  <p className="text-lg font-semibold tabular-nums">{Math.round(scoring.riskScore)}</p>
                </div>
              </div>
              <div className="space-y-3">
                <ProgressBar value={scoring.components.yieldQuality} label="Yield Quality" />
                <ProgressBar value={scoring.components.cashFlowStrength} label="Cash Flow Strength" />
                <ProgressBar value={scoring.components.financingRisk} label="Financing (lower risk)" />
                <ProgressBar value={scoring.components.locationGrowth} label="Location Growth" />
                <ProgressBar value={scoring.components.rentalDemand} label="Rental Demand" />
                <ProgressBar value={scoring.components.affordabilityRatio} label="Affordability" />
                <ProgressBar value={scoring.components.downsideExposure} label="Downside Protection" />
              </div>
              {scoring.explanation?.length > 0 && (
                <div className="border-t border-border pt-3 space-y-1.5">
                  {scoring.explanation.map((e: string, i: number) => (
                    <p key={i} className="text-xs text-muted-foreground leading-relaxed">· {e}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Scenarios */}
      {scenarios && (
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">Scenario Analysis</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { key: "optimistic", label: "Optimistic", data: scenarios.optimistic },
              { key: "realistic", label: "Realistic", data: scenarios.realistic },
              { key: "pessimistic", label: "Stress Test", data: scenarios.pessimistic },
            ].map(({ key, label, data }) => (
              <div
                key={key}
                data-testid={`scenario-${key}`}
                className={`rounded-lg border p-4 ${
                  key === "pessimistic"
                    ? "border-red-200 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/20"
                    : key === "optimistic"
                      ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                      : "border-blue-200 bg-blue-50/50 dark:border-blue-900/50 dark:bg-blue-950/20"
                }`}
              >
                <p className="text-sm font-semibold mb-2">{label}</p>
                <div className="space-y-1.5 text-xs">
                  <ScRow label="Cash Flow/mo" value={data?.outputs?.monthlyCashFlow != null ? fmt(data.outputs.monthlyCashFlow) : "—"} />
                  <ScRow label="Net Yield" value={data?.outputs?.netYield != null ? pct(data.outputs.netYield) : "—"} />
                  <ScRow label="Equity (5yr)" value={data?.outputs?.equityAfter5yr != null ? fmtK(data.outputs.equityAfter5yr) : "—"} />
                  <ScRow label="Total Return (10yr)" value={data?.outputs?.totalReturnAfter10yr != null ? fmtK(data.outputs.totalReturnAfter10yr) : "—"} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Area analytics */}
      {postcodeAnalytics && (
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-3">Area Analytics — {postcodeAnalytics.district}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard label="Avg. Price" value={fmt(postcodeAnalytics.averagePropertyPrice)} />
            <MetricCard label="Area Yield" value={pct(postcodeAnalytics.averageRentalYield)} />
            <MetricCard label="1yr Growth" value={`${postcodeAnalytics.priceGrowth1yr?.toFixed(1) ?? "—"}%`} />
            <MetricCard label="5yr Growth" value={`${postcodeAnalytics.priceGrowth5yr?.toFixed(1) ?? "—"}%`} />
          </div>
        </div>
      )}

      {/* EPC */}
      {epc?.rating && (
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-3">Energy Performance</h2>
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 flex items-center justify-center rounded-lg text-2xl font-bold text-white ${epcColor(epc.rating)}`}>
              {epc.rating}
            </div>
            <div className="text-sm space-y-1">
              {epc.energyEfficiencyCurrent && <p className="text-muted-foreground">Score: {epc.energyEfficiencyCurrent}/100</p>}
              {epc.heatingCostCurrent && <p className="text-muted-foreground">Heating cost: {fmt(epc.heatingCostCurrent)}/yr</p>}
            </div>
          </div>
        </div>
      )}

      {/* Recommendations */}
      {recs.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-3">Recommendations</h2>
          <div className="space-y-2">
            {recs.map((r: any, i: number) => (
              <RecommendationCard key={i} recommendation={r} data-testid={`rec-${i}`} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, bold, dimValue, className }: { label: string; value: string; bold?: boolean; dimValue?: boolean; className?: string }) {
  return (
    <div className={`flex items-center justify-between gap-2 ${className ?? ""}`}>
      <span className="text-muted-foreground">{label}</span>
      <span className={`tabular-nums ${bold ? "font-semibold text-foreground" : dimValue ? "text-muted-foreground" : "text-foreground"}`}>{value}</span>
    </div>
  );
}

function ScRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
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

function epcColor(rating: string): string {
  const map: Record<string, string> = {
    A: "bg-green-600", B: "bg-green-500", C: "bg-lime-500",
    D: "bg-yellow-500", E: "bg-orange-500", F: "bg-red-500", G: "bg-red-700",
  };
  return map[rating.toUpperCase()] ?? "bg-slate-500";
}
