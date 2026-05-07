import { useState } from "react";
import { Link } from "wouter";
import { useListProperties, getListPropertiesQueryKey } from "@workspace/api-client-react";
import { ScoreBadge } from "@/components/ScoreBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Plus, ChevronRight, Search } from "lucide-react";
import { Link as WouterLink } from "wouter";

const fmt = (n: number) =>
  n >= 1_000_000 ? `£${(n / 1_000_000).toFixed(2)}m` : `£${(n / 1_000).toFixed(0)}k`;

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

const PROPERTY_TYPES = ["all", "detached", "semi-detached", "terraced", "flat"];

export default function Properties() {
  const [sortBy, setSortBy] = useState<"createdAt" | "price" | "yield" | "score">("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const limit = 20;

  const { data, isLoading } = useListProperties(
    { page, limit, sortBy, sortDir },
    { query: { queryKey: getListPropertiesQueryKey({ page, limit, sortBy, sortDir }) } },
  );

  const properties = data?.properties ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.ceil(total / limit);

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground" data-testid="heading-properties">Saved Properties</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{total} properties tracked</p>
        </div>
        <Link href="/analyse">
          <Button size="sm" data-testid="button-add-property">
            <Plus className="h-4 w-4 mr-1.5" />
            Add Property
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
          <SelectTrigger className="w-36 h-8 text-xs" data-testid="select-sort-by">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="createdAt">Date Added</SelectItem>
            <SelectItem value="price">Purchase Price</SelectItem>
            <SelectItem value="yield">Gross Yield</SelectItem>
            <SelectItem value="score">Investment Score</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sortDir} onValueChange={(v) => setSortDir(v as typeof sortDir)}>
          <SelectTrigger className="w-28 h-8 text-xs" data-testid="select-sort-dir">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">Highest first</SelectItem>
            <SelectItem value="asc">Lowest first</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : properties.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Building2 className="h-10 w-10 text-muted-foreground mb-3" />
          <h2 className="text-base font-semibold">No properties saved</h2>
          <p className="text-sm text-muted-foreground mt-1">Analyse a property and save it to see it here.</p>
          <Link href="/analyse">
            <Button className="mt-4" size="sm" data-testid="button-go-analyse">
              Analyse a Property
            </Button>
          </Link>
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Property</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Price</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden sm:table-cell">Gross Yield</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Net Yield</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Monthly Rent</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Score</th>
                  <th className="px-2" />
                </tr>
              </thead>
              <tbody>
                {properties.map((p: any) => (
                  <tr
                    key={p.id}
                    data-testid={`row-property-${p.id}`}
                    className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium text-foreground truncate max-w-[220px]">{p.address}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.postcode} · {p.bedrooms}bd · {p.propertyType}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium">
                      {fmt(p.purchasePrice)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums hidden sm:table-cell">
                      <span className={p.grossYield >= 5 ? "yield-positive" : p.grossYield >= 4 ? "yield-neutral" : "yield-negative"}>
                        {p.grossYield != null ? `${Number(p.grossYield).toFixed(2)}%` : "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums hidden md:table-cell text-muted-foreground">
                      {p.netYield != null ? `${Number(p.netYield).toFixed(2)}%` : "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums hidden lg:table-cell text-muted-foreground">
                      {p.estimatedRent != null ? fmt(p.estimatedRent) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.investmentScore != null ? (
                        <ScoreBadge
                          grade={gradeFromScore(p.investmentScore)}
                          score={p.investmentScore}
                          size="sm"
                          data-testid={`badge-score-${p.id}`}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-2 py-3">
                      <Link href={`/properties/${p.id}`}>
                        <span data-testid={`link-detail-${p.id}`} className="cursor-pointer">
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pageCount > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted-foreground">
                Page {page} of {pageCount} · {total} total
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  data-testid="button-prev-page"
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= pageCount}
                  onClick={() => setPage((p) => p + 1)}
                  data-testid="button-next-page"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
