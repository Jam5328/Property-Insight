import { useGetMarketOverview, useGetMortgageRates, getGetMarketOverviewQueryKey, getGetMortgageRatesQueryKey } from "@workspace/api-client-react";
import { MetricCard } from "@/components/MetricCard";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { TrendingUp } from "lucide-react";

const fmt = (n: number) =>
  n >= 1_000_000 ? `£${(n / 1_000_000).toFixed(2)}m` : `£${Math.round(n).toLocaleString()}`;

export default function Market() {
  const { data: overview, isLoading: overviewLoading } = useGetMarketOverview({
    query: { queryKey: getGetMarketOverviewQueryKey() },
  });

  const { data: ratesData, isLoading: ratesLoading } = useGetMortgageRates(
    {},
    { query: { queryKey: getGetMortgageRatesQueryKey({}) } },
  );

  if (overviewLoading || ratesLoading) {
    return (
      <div className="p-6 space-y-5">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
        </div>
        <Skeleton className="h-80 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  const regions = overview?.regionalBreakdown ?? [];
  const rates = ratesData?.rates ?? [];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground" data-testid="heading-market">UK Market Overview</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Current market data — {overview?.dataSource ?? ""}
        </p>
      </div>

      {/* Headline metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricCard
          label="UK Average Price"
          value={fmt(overview?.ukAveragePrice ?? 0)}
          data-testid="metric-uk-avg-price"
        />
        <MetricCard
          label="Annual Growth"
          value={`${overview?.ukAnnualGrowth?.toFixed(1) ?? "—"}%`}
          trend={(overview?.ukAnnualGrowth ?? 0) > 0 ? "up" : "down"}
          data-testid="metric-uk-growth"
        />
        <MetricCard
          label="Bank Base Rate"
          value={`${overview?.bankBaseRate?.toFixed(2) ?? "—"}%`}
          data-testid="metric-base-rate"
        />
        <MetricCard
          label="Avg. Mortgage Rate"
          value={`${overview?.averageMortgageRate?.toFixed(2) ?? "—"}%`}
          sub="BTL 75% LTV"
          data-testid="metric-mortgage-rate"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricCard label="National Avg. Yield" value={`${overview?.averageRentalYield?.toFixed(1) ?? "—"}%`} />
        <MetricCard label="Monthly Transactions" value={(overview?.nationalTransactionVolume ?? 0).toLocaleString()} sub="England & Wales" />
        <MetricCard label="HPI Index" value={overview?.hpiIndex?.toFixed(1) ?? "—"} sub="ONS base 2015 = 100" />
        <MetricCard label="Data Date" value={new Date(overview?.lastUpdated ?? "").toLocaleDateString("en-GB", { month: "short", year: "numeric" })} />
      </div>

      {/* Regional chart */}
      <div className="rounded-lg border border-border bg-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-foreground">Average House Price by Region</h2>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={regions} layout="vertical" margin={{ left: 120, right: 10, top: 0, bottom: 0 }}>
            <XAxis
              type="number"
              tick={{ fontSize: 11 }}
              tickFormatter={(v) => `£${(v / 1000).toFixed(0)}k`}
            />
            <YAxis type="category" dataKey="region" tick={{ fontSize: 11 }} width={120} />
            <Tooltip
              contentStyle={{ fontSize: 12, borderRadius: 6 }}
              formatter={(v: number) => [fmt(v), "Avg. Price"]}
            />
            <Bar dataKey="averagePrice" radius={[0, 3, 3, 0]}>
              {regions.map((_: any, i: number) => (
                <Cell key={i} fill={`hsl(213 94% ${42 + i * 4}%)`} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Yield by region */}
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground mb-4">Rental Yield by Region</h2>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={regions} layout="vertical" margin={{ left: 120, right: 40, top: 0, bottom: 0 }}>
            <XAxis
              type="number"
              tick={{ fontSize: 11 }}
              tickFormatter={(v) => `${v.toFixed(1)}%`}
              domain={[0, 9]}
            />
            <YAxis type="category" dataKey="region" tick={{ fontSize: 11 }} width={120} />
            <Tooltip
              contentStyle={{ fontSize: 12, borderRadius: 6 }}
              formatter={(v: number) => [`${v.toFixed(1)}%`, "Avg. Yield"]}
            />
            <Bar dataKey="averageYield" radius={[0, 3, 3, 0]}>
              {regions.map((r: any, i: number) => (
                <Cell
                  key={i}
                  fill={r.averageYield >= 7 ? "hsl(142 71% 45%)" : r.averageYield >= 5.5 ? "hsl(213 94% 52%)" : "hsl(38 92% 50%)"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Mortgage rates table */}
      {rates.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground">Current BTL Mortgage Rates</h2>
            <span className="text-xs text-muted-foreground">Bank base rate: {ratesData?.bankOfEnglandBaseRate?.toFixed(2)}%</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 px-3 text-xs font-medium text-muted-foreground">Lender</th>
                  <th className="text-left py-2 px-3 text-xs font-medium text-muted-foreground">Product</th>
                  <th className="text-right py-2 px-3 text-xs font-medium text-muted-foreground">Rate</th>
                  <th className="text-right py-2 px-3 text-xs font-medium text-muted-foreground">APR</th>
                  <th className="text-right py-2 px-3 text-xs font-medium text-muted-foreground">Max LTV</th>
                  <th className="text-right py-2 px-3 text-xs font-medium text-muted-foreground">Fee</th>
                </tr>
              </thead>
              <tbody>
                {rates.map((r: any, i: number) => (
                  <tr
                    key={i}
                    data-testid={`row-rate-${i}`}
                    className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-medium">{r.lender}</td>
                    <td className="py-2.5 px-3 text-muted-foreground">{r.product}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-medium">{r.rate.toFixed(2)}%</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">{r.apr.toFixed(1)}%</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{r.ltv}%</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">
                      {r.fee === 0 ? "None" : `£${r.fee.toLocaleString()}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground mt-3">{ratesData?.dataSource}</p>
        </div>
      )}
    </div>
  );
}
