import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAnalyseProperty, useCreateProperty, useListProperties, getListPropertiesQueryKey, getGetPortfolioSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricCard } from "@/components/MetricCard";
import { ScoreBadge } from "@/components/ScoreBadge";
import { ProgressBar } from "@/components/ProgressBar";
import { RecommendationCard } from "@/components/RecommendationCard";
import { useToast } from "@/hooks/use-toast";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid, Legend } from "recharts";
import { Building2, Search, BookmarkPlus, ChevronDown, ChevronUp } from "lucide-react";

const schema = z.object({
  address: z.string().min(5, "Enter full address"),
  postcode: z.string().min(2, "Enter postcode").transform((v) => v.toUpperCase().trim()),
  propertyType: z.enum(["detached", "semi-detached", "terraced", "flat"]),
  bedrooms: z.coerce.number().int().min(0).max(10),
  purchasePrice: z.coerce.number().min(10000, "Enter a valid price"),
  estimatedRent: z.coerce.number().min(0),
  deposit: z.coerce.number().min(0).optional(),
  mortgageRate: z.coerce.number().min(0).max(20).optional(),
  mortgageTerm: z.coerce.number().int().min(5).max(35).optional(),
  isAdditionalProperty: z.boolean().optional(),
  isFirstTimeBuyer: z.boolean().optional(),
});

type FormData = z.infer<typeof schema>;

const fmt = (n: number) =>
  n >= 1_000_000 ? `£${(n / 1_000_000).toFixed(2)}m` : `£${Math.round(n).toLocaleString()}`;
const fmtK = (n: number) => `£${(n / 1000).toFixed(0)}k`;
const pct = (n: number) => `${n.toFixed(2)}%`;

export default function Analyse() {
  const [result, setResult] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [showAllRecs, setShowAllRecs] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const analyse = useAnalyseProperty();
  const createProperty = useCreateProperty();

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      address: "",
      postcode: "",
      propertyType: "terraced",
      bedrooms: 3,
      purchasePrice: 250000,
      estimatedRent: 1200,
      deposit: 62500,
      mortgageRate: 5.39,
      mortgageTerm: 25,
      isAdditionalProperty: true,
      isFirstTimeBuyer: false,
    },
  });

  const onSubmit = (data: FormData) => {
    const deposit = data.deposit ?? data.purchasePrice * 0.25;
    analyse.mutate(
      {
        data: {
          address: data.address,
          postcode: data.postcode,
          propertyType: data.propertyType,
          bedrooms: data.bedrooms,
          purchasePrice: data.purchasePrice,
          estimatedRent: data.estimatedRent,
          deposit,
          mortgageRate: data.mortgageRate ?? 5.39,
          mortgageTerm: data.mortgageTerm ?? 25,
          isAdditionalProperty: data.isAdditionalProperty ?? true,
          isFirstTimeBuyer: data.isFirstTimeBuyer ?? false,
        },
      },
      {
        onSuccess: (res) => {
          setResult({ ...res, _formData: data, _deposit: deposit });
          toast({ title: "Analysis complete", description: `Score: ${res.scoring?.overallScore?.toFixed(0)}/100 · Grade: ${res.scoring?.grade}` });
        },
        onError: (err: any) => {
          toast({ title: "Analysis failed", description: err?.message ?? "Unknown error", variant: "destructive" });
        },
      },
    );
  };

  const saveProperty = async () => {
    if (!result) return;
    setSaving(true);
    const fd = result._formData as FormData;
    try {
      await createProperty.mutateAsync({
        data: {
          address: fd.address,
          postcode: fd.postcode,
          propertyType: fd.propertyType,
          bedrooms: fd.bedrooms,
          purchasePrice: fd.purchasePrice,
          estimatedRent: fd.estimatedRent,
        },
      });
      queryClient.invalidateQueries({ queryKey: getListPropertiesQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetPortfolioSummaryQueryKey() });
      toast({ title: "Property saved", description: `${fd.address} added to your portfolio` });
    } catch (err: any) {
      toast({ title: "Save failed", description: err?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground" data-testid="heading-analyse">Property Analyser</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Enter property details to run a full UK investment analysis</p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[380px_1fr]">
        {/* Form */}
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">Property Details</h2>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
              <FormField control={form.control} name="address" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Full Address</FormLabel>
                  <FormControl><Input {...field} placeholder="12 Example Street, London" data-testid="input-address" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="grid grid-cols-2 gap-2">
                <FormField control={form.control} name="postcode" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Postcode</FormLabel>
                    <FormControl><Input {...field} placeholder="SW1A 1AA" data-testid="input-postcode" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="propertyType" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger data-testid="select-property-type"><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="detached">Detached</SelectItem>
                        <SelectItem value="semi-detached">Semi-Detached</SelectItem>
                        <SelectItem value="terraced">Terraced</SelectItem>
                        <SelectItem value="flat">Flat</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <FormField control={form.control} name="bedrooms" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Bedrooms</FormLabel>
                  <FormControl><Input {...field} type="number" min={0} max={10} data-testid="input-bedrooms" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="border-t border-border pt-3 mt-3">
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Financials</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <FormField control={form.control} name="purchasePrice" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Purchase Price (£)</FormLabel>
                    <FormControl><Input {...field} type="number" data-testid="input-purchase-price" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="estimatedRent" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Monthly Rent (£)</FormLabel>
                    <FormControl><Input {...field} type="number" data-testid="input-monthly-rent" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <FormField control={form.control} name="deposit" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Deposit (£)</FormLabel>
                    <FormControl><Input {...field} type="number" data-testid="input-deposit" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="mortgageRate" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Mortgage Rate (%)</FormLabel>
                    <FormControl><Input {...field} type="number" step="0.01" data-testid="input-mortgage-rate" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <FormField control={form.control} name="mortgageTerm" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Mortgage Term (years)</FormLabel>
                  <FormControl><Input {...field} type="number" data-testid="input-mortgage-term" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <Button
                type="submit"
                className="w-full"
                disabled={analyse.isPending}
                data-testid="button-run-analysis"
              >
                {analyse.isPending ? (
                  <span className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
                    Analysing...
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <Search className="h-4 w-4" />
                    Run Analysis
                  </span>
                )}
              </Button>
            </form>
          </Form>
        </div>

        {/* Results */}
        <div className="space-y-5">
          {analyse.isPending && <AnalysisLoading />}

          {!analyse.isPending && !result && (
            <div className="flex flex-col items-center justify-center py-32 text-center text-muted-foreground">
              <Search className="h-10 w-10 mb-3 opacity-30" />
              <p className="text-sm">Enter property details and run an analysis to see results</p>
            </div>
          )}

          {result && !analyse.isPending && <AnalysisResults result={result} onSave={saveProperty} saving={saving} />}
        </div>
      </div>
    </div>
  );
}

function AnalysisLoading() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
      </div>
      <Skeleton className="h-48 rounded-lg" />
      <Skeleton className="h-64 rounded-lg" />
    </div>
  );
}

function AnalysisResults({ result, onSave, saving }: { result: any; onSave: () => void; saving: boolean }) {
  const [showAllRecs, setShowAllRecs] = useState(false);
  const financial = result.financial;
  const scoring = result.scoring;
  const scenarios = result.scenarios;
  const recs = result.recommendations ?? [];
  const postcode = result.postcodeAnalytics;
  const comparables = result.comparables;
  const epc = result.epc;

  const visibleRecs = showAllRecs ? recs : recs.slice(0, 4);

  // Build scenario comparison data
  const scenarioData = [
    { name: "Pessimistic", cashFlow: scenarios?.pessimistic?.outputs?.monthlyCashFlow ?? 0, yield: scenarios?.pessimistic?.outputs?.netYield ?? 0 },
    { name: "Realistic", cashFlow: scenarios?.realistic?.outputs?.monthlyCashFlow ?? 0, yield: scenarios?.realistic?.outputs?.netYield ?? 0 },
    { name: "Optimistic", cashFlow: scenarios?.optimistic?.outputs?.monthlyCashFlow ?? 0, yield: scenarios?.optimistic?.outputs?.netYield ?? 0 },
  ];

  // Equity projection data
  const equityData = [
    { year: "Now", equity: financial.deposit },
    { year: "5yr", equity: financial.equityAfter5Years },
    { year: "10yr", equity: financial.equityAfter10Years },
  ];

  return (
    <div className="space-y-5" data-testid="analysis-results">
      {/* Save action */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {scoring && <ScoreBadge grade={scoring.grade} score={scoring.overallScore} size="lg" data-testid="badge-overall-grade" />}
          <div>
            <p className="text-sm font-semibold text-foreground">Investment Score: {scoring?.overallScore?.toFixed(0)}/100</p>
            <p className="text-xs text-muted-foreground">Confidence: {scoring?.confidenceScore?.toFixed(0)}%</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onSave} disabled={saving} data-testid="button-save-property">
          <BookmarkPlus className="h-4 w-4 mr-1.5" />
          {saving ? "Saving..." : "Save Property"}
        </Button>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricCard
          label="Gross Yield"
          value={pct(financial.grossYield)}
          trend={financial.grossYield >= 5.5 ? "up" : financial.grossYield >= 4 ? "neutral" : "down"}
          trendValue={financial.grossYield >= 5.5 ? "Above average" : financial.grossYield >= 4 ? "Average" : "Below average"}
          data-testid="metric-gross-yield"
        />
        <MetricCard
          label="Net Yield"
          value={pct(financial.netYield)}
          sub={`after all costs`}
          data-testid="metric-net-yield"
        />
        <MetricCard
          label="Monthly Cash Flow"
          value={fmt(financial.monthlyCashFlow)}
          trend={financial.monthlyCashFlow >= 100 ? "up" : financial.monthlyCashFlow >= 0 ? "neutral" : "down"}
          trendValue={financial.monthlyCashFlow >= 0 ? "Positive" : "Negative"}
          data-testid="metric-cash-flow"
        />
        <MetricCard
          label="Cash-on-Cash Return"
          value={pct(financial.cashOnCashReturn)}
          sub="on total cash invested"
          data-testid="metric-coc-return"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Financial breakdown */}
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground">Financial Breakdown</h3>

          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Acquisition</p>
            <div className="space-y-1.5 text-sm">
              <Row label="Purchase Price" value={fmt(financial.purchasePrice)} />
              <Row label="Stamp Duty (SDLT)" value={fmt(financial.stampDuty)} dimValue />
              <Row label="Total Acquisition Cost" value={fmt(financial.totalAcquisitionCost)} bold />
              <Row label="Deposit" value={fmt(financial.deposit)} />
              <Row label="Loan Amount" value={fmt(financial.loanAmount)} />
              <Row label="LTV" value={pct(financial.ltv)} dimValue />
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Annual Income vs Costs</p>
            <div className="space-y-1.5 text-sm">
              <Row label="Gross Rental Income" value={fmt(financial.annualRent)} />
              <Row label="Mortgage Payments" value={`-${fmt(financial.annualMortgageCost)}`} dimValue />
              <Row label="Maintenance (1%)" value={`-${fmt(financial.annualMaintenanceCost)}`} dimValue />
              <Row label="Management Fee (10%)" value={`-${fmt(financial.annualManagementFee)}`} dimValue />
              <Row label="Insurance" value={`-${fmt(financial.annualInsurance)}`} dimValue />
              <Row label="Void Allowance" value={`-${fmt(financial.annualVoidCost)}`} dimValue />
              <div className="border-t border-border pt-1.5 mt-1.5">
                <Row label="Net Annual Income" value={fmt(financial.netAnnualIncome)} bold className={financial.netAnnualIncome >= 0 ? "yield-positive" : "yield-negative"} />
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Returns</p>
            <div className="space-y-1.5 text-sm">
              <Row label="Break-Even Occupancy" value={pct(financial.breakEvenOccupancy)} />
              <Row label="Payback Period" value={`${financial.paybackPeriodYears < 999 ? `${Math.round(financial.paybackPeriodYears)} years` : "N/A"}`} />
              <Row label="Monthly Mortgage" value={fmt(financial.monthlyMortgagePayment)} />
            </div>
          </div>
        </div>

        {/* Score breakdown */}
        {scoring && (
          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Score Breakdown</h3>
            <div className="grid grid-cols-3 gap-3 text-center mb-2">
              <div className="rounded-md bg-muted/50 p-2">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Investment</p>
                <p className="text-lg font-semibold tabular-nums" data-testid="score-investment">{Math.round(scoring.investmentScore)}</p>
              </div>
              <div className="rounded-md bg-muted/50 p-2">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Opportunity</p>
                <p className="text-lg font-semibold tabular-nums" data-testid="score-opportunity">{Math.round(scoring.opportunityScore)}</p>
              </div>
              <div className="rounded-md bg-muted/50 p-2">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Risk</p>
                <p className="text-lg font-semibold tabular-nums" data-testid="score-risk">{Math.round(scoring.riskScore)}</p>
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
                {scoring.explanation.map((exp: string, i: number) => (
                  <p key={i} className="text-xs text-muted-foreground leading-relaxed">{exp}</p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Scenario comparison */}
      {scenarios && (
        <div className="rounded-lg border border-border bg-card p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Scenario Analysis</h3>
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
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-semibold">{label}</p>
                  <ViabilityBadge rating={data?.viabilityRating} />
                </div>
                <div className="space-y-2 text-xs">
                  <ScenarioRow label="Monthly Cash Flow" value={data?.outputs?.monthlyCashFlow != null ? fmt(data.outputs.monthlyCashFlow) : "—"} />
                  <ScenarioRow label="Net Yield" value={data?.outputs?.netYield != null ? pct(data.outputs.netYield) : "—"} />
                  <ScenarioRow label="Cash-on-Cash" value={data?.outputs?.cashOnCashReturn != null ? pct(data.outputs.cashOnCashReturn) : "—"} />
                  <ScenarioRow label="Equity (5yr)" value={data?.outputs?.equityAfter5yr != null ? fmtK(data.outputs.equityAfter5yr) : "—"} />
                  <ScenarioRow label="Total Return (10yr)" value={data?.outputs?.totalReturnAfter10yr != null ? fmtK(data.outputs.totalReturnAfter10yr) : "—"} />
                </div>
                {data?.assumptions && (
                  <div className="border-t border-current/10 pt-2 mt-2 text-[10px] text-muted-foreground space-y-0.5">
                    <p>Rent change: {data.assumptions.rentChange > 0 ? "+" : ""}{data.assumptions.rentChange}%</p>
                    <p>Rate change: {data.assumptions.interestRateChange > 0 ? "+" : ""}{data.assumptions.interestRateChange}%</p>
                    <p>Void weeks: {data.assumptions.voidWeeks}w/yr</p>
                    <p>Appreciation: {data.assumptions.appreciationRate}% p.a.</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Area analytics */}
      {postcode && (
        <div className="rounded-lg border border-border bg-card p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Area Analytics — {postcode.district}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard label="Avg. Property Price" value={fmt(postcode.averagePropertyPrice)} />
            <MetricCard label="Avg. Rental Yield" value={pct(postcode.averageRentalYield)} />
            <MetricCard label="1-yr Price Growth" value={`${postcode.priceGrowth1yr?.toFixed(1) ?? "—"}%`} trend={postcode.priceGrowth1yr > 0 ? "up" : "down"} />
            <MetricCard label="5-yr Price Growth" value={`${postcode.priceGrowth5yr?.toFixed(1) ?? "—"}%`} trend={postcode.priceGrowth5yr > 10 ? "up" : "neutral"} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard label="Rental Demand" value={`${postcode.rentalDemandScore}/100`} />
            <MetricCard label="Investment Grade" value={postcode.investmentGrade} />
            <MetricCard label="Affordability Ratio" value={`${postcode.affordabilityRatio}x`} />
            <MetricCard label="Liquidity Score" value={`${postcode.liquidityScore}/100`} />
          </div>
          {postcode.keyInsights?.length > 0 && (
            <div className="mt-3 border-t border-border pt-3 space-y-1.5">
              {postcode.keyInsights.map((insight: string, i: number) => (
                <p key={i} className="text-xs text-muted-foreground">· {insight}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Comparables */}
      {comparables?.comparables?.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground">Comparable Sales — {comparables.postcode}</h3>
            <span className="text-xs text-muted-foreground">{comparables.summary?.count} transactions</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 mb-4">
            <MetricCard label="Average Price" value={fmt(comparables.summary?.averagePrice ?? 0)} />
            <MetricCard label="Median Price" value={fmt(comparables.summary?.medianPrice ?? 0)} />
            <MetricCard label="Price Range" value={`${fmtK(comparables.summary?.minPrice ?? 0)}–${fmtK(comparables.summary?.maxPrice ?? 0)}`} />
            <MetricCard label="Market Trend" value={comparables.summary?.marketTrend ?? "—"} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-1.5 px-2 text-muted-foreground font-medium">Address</th>
                  <th className="text-right py-1.5 px-2 text-muted-foreground font-medium">Type</th>
                  <th className="text-right py-1.5 px-2 text-muted-foreground font-medium">Price</th>
                  <th className="text-right py-1.5 px-2 text-muted-foreground font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {comparables.comparables.slice(0, 8).map((c: any, i: number) => (
                  <tr key={i} className="border-b border-border/50 last:border-0">
                    <td className="py-1.5 px-2 text-foreground">{c.address || "—"}</td>
                    <td className="py-1.5 px-2 text-right text-muted-foreground">{c.propertyType}</td>
                    <td className="py-1.5 px-2 text-right font-medium tabular-nums">{fmt(c.soldPrice)}</td>
                    <td className="py-1.5 px-2 text-right text-muted-foreground">{c.soldDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EPC */}
      {epc && (
        <div className="rounded-lg border border-border bg-card p-5">
          <h3 className="text-sm font-semibold text-foreground mb-3">Energy Performance Certificate</h3>
          <div className="flex items-start gap-6">
            {epc.rating && (
              <div className="flex flex-col items-center">
                <div className={`w-14 h-14 flex items-center justify-center rounded-lg text-2xl font-bold text-white ${epcColor(epc.rating)}`} data-testid="epc-rating">
                  {epc.rating}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Current</p>
              </div>
            )}
            <div className="flex-1 text-sm space-y-1.5">
              {epc.propertyType && <Row label="Property Type" value={epc.propertyType} />}
              {epc.heatingCostCurrent && <Row label="Heating Cost (current)" value={fmt(epc.heatingCostCurrent)} />}
              {epc.heatingCostPotential && <Row label="Heating Cost (potential)" value={fmt(epc.heatingCostPotential)} />}
              {epc.energyEfficiencyCurrent && <Row label="Energy Efficiency Score" value={`${epc.energyEfficiencyCurrent}/100`} />}
              <p className="text-xs text-muted-foreground">{epc.dataSource}</p>
            </div>
          </div>
        </div>
      )}

      {/* Recommendations */}
      {recs.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-5">
          <h3 className="text-sm font-semibold text-foreground mb-3">Recommendations ({recs.length})</h3>
          <div className="space-y-2">
            {visibleRecs.map((r: any, i: number) => (
              <RecommendationCard key={i} recommendation={r} data-testid={`rec-${i}`} />
            ))}
          </div>
          {recs.length > 4 && (
            <button
              className="mt-3 flex items-center gap-1 text-xs text-primary hover:underline"
              onClick={() => setShowAllRecs(!showAllRecs)}
              data-testid="button-toggle-recs"
            >
              {showAllRecs ? <><ChevronUp className="h-3.5 w-3.5" /> Show less</> : <><ChevronDown className="h-3.5 w-3.5" /> Show {recs.length - 4} more</>}
            </button>
          )}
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

function ScenarioRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

function ViabilityBadge({ rating }: { rating?: string }) {
  const colors: Record<string, string> = {
    excellent: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300",
    good: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300",
    marginal: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
    poor: "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300",
    "non-viable": "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300",
  };
  if (!rating) return null;
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${colors[rating] ?? ""}`}>
      {rating}
    </span>
  );
}

function epcColor(rating: string): string {
  const map: Record<string, string> = {
    A: "bg-green-600", B: "bg-green-500", C: "bg-lime-500",
    D: "bg-yellow-500", E: "bg-orange-500", F: "bg-red-500", G: "bg-red-700",
  };
  return map[rating.toUpperCase()] ?? "bg-slate-500";
}

