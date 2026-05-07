/**
 * Recommendation Engine — Generates explainable, prioritised investment recommendations.
 * All recommendations reference specific metrics and avoid fake certainty.
 */

import type { FinancialMetrics } from "./financialEngine.js";
import type { ScoringResult } from "./investmentScoring.js";
import type { PostcodeAnalyticsData } from "./ukDataIntegrations.js";

export interface Recommendation {
  type: "positive" | "warning" | "risk" | "opportunity" | "info";
  title: string;
  detail: string;
  metric: string | null;
  metricValue: string | null;
  priority: number;
}

export function generateRecommendations(
  financial: FinancialMetrics,
  scoring: ScoringResult,
  postcode: PostcodeAnalyticsData,
  epcRating?: string | null,
): Recommendation[] {
  const recs: Recommendation[] = [];
  let priority = 1;

  // ── HIGH PRIORITY — Risks ─────────────────────────────────────────────────

  if (financial.monthlyCashFlow < -200) {
    recs.push({
      type: "risk",
      title: "Significant Negative Cash Flow",
      detail: `This property costs £${Math.abs(Math.round(financial.monthlyCashFlow))}/month more to hold than it generates in rent. You will need to top up from other income sources each month, which compounds over void periods and rate rises.`,
      metric: "Monthly Cash Flow",
      metricValue: `£${Math.round(financial.monthlyCashFlow)}`,
      priority: priority++,
    });
  } else if (financial.monthlyCashFlow < 0) {
    recs.push({
      type: "warning",
      title: "Negative Cash Flow",
      detail: `Monthly shortfall of £${Math.abs(Math.round(financial.monthlyCashFlow))} means this property requires supplemental funding. Acceptable if you're focused on capital growth, but leaves little buffer for voids or repairs.`,
      metric: "Monthly Cash Flow",
      metricValue: `£${Math.round(financial.monthlyCashFlow)}`,
      priority: priority++,
    });
  }

  if (financial.ltv > 80) {
    recs.push({
      type: "risk",
      title: "High Loan-to-Value Ratio",
      detail: `An LTV of ${financial.ltv.toFixed(1)}% leaves minimal equity buffer. If property values fall even 10%, you could face negative equity. Most BTL lenders cap at 75% LTV for best rates.`,
      metric: "LTV",
      metricValue: `${financial.ltv.toFixed(1)}%`,
      priority: priority++,
    });
  }

  if (epcRating && ["F", "G"].includes(epcRating.toUpperCase())) {
    recs.push({
      type: "risk",
      title: "EPC Rating Below Minimum Threshold",
      detail: `EPC rating ${epcRating} is below the proposed minimum EPC C standard for new UK tenancies. Properties failing to meet this threshold face potential unlettability without significant energy efficiency improvements (typically £5,000–£20,000).`,
      metric: "EPC Rating",
      metricValue: epcRating,
      priority: priority++,
    });
  }

  if (financial.breakEvenOccupancy > 90) {
    recs.push({
      type: "risk",
      title: "Very High Break-Even Occupancy Required",
      detail: `You need ${financial.breakEvenOccupancy.toFixed(0)}% occupancy to cover all costs — less than 4 weeks void per year. Any additional void or unexpected expense could push you into loss.`,
      metric: "Break-Even Occupancy",
      metricValue: `${financial.breakEvenOccupancy.toFixed(0)}%`,
      priority: priority++,
    });
  }

  // ── MEDIUM PRIORITY — Warnings ────────────────────────────────────────────

  if (financial.grossYield < 4) {
    recs.push({
      type: "warning",
      title: "Below-Average Gross Yield",
      detail: `A gross yield of ${financial.grossYield.toFixed(2)}% is below the UK BTL average of approximately 4.8%. This is only viable if strong capital appreciation is expected, or if you are financing mostly with cash.`,
      metric: "Gross Yield",
      metricValue: `${financial.grossYield.toFixed(2)}%`,
      priority: priority++,
    });
  }

  if (financial.ltv > 75 && financial.ltv <= 80) {
    recs.push({
      type: "warning",
      title: "Elevated LTV May Limit Remortgage Options",
      detail: `At ${financial.ltv.toFixed(1)}% LTV, you're above the 75% threshold preferred by most BTL lenders for best-rate products. Consider a larger deposit to access better rates and reduce monthly costs.`,
      metric: "LTV",
      metricValue: `${financial.ltv.toFixed(1)}%`,
      priority: priority++,
    });
  }

  if (epcRating && epcRating.toUpperCase() === "E") {
    recs.push({
      type: "warning",
      title: "EPC Rating E — Future Compliance Risk",
      detail: `EPC E is currently lettable but at risk under proposed 2025 regulations requiring minimum EPC C. Budget for energy efficiency improvements (loft insulation, heat pump, double glazing) to future-proof this investment.`,
      metric: "EPC Rating",
      metricValue: epcRating,
      priority: priority++,
    });
  }

  if (postcode.affordabilityRatio > 10) {
    recs.push({
      type: "warning",
      title: "High Affordability Ratio in This Area",
      detail: `Property prices in ${postcode.district} are ${postcode.affordabilityRatio.toFixed(1)}x local earnings — well above the national average of 8x. This limits the pool of buyers and potential rental growth.`,
      metric: "Price-to-Earnings Ratio",
      metricValue: `${postcode.affordabilityRatio.toFixed(1)}x`,
      priority: priority++,
    });
  }

  // ── POSITIVE SIGNALS ──────────────────────────────────────────────────────

  if (financial.grossYield >= 7) {
    recs.push({
      type: "positive",
      title: "Excellent Gross Yield",
      detail: `A gross yield of ${financial.grossYield.toFixed(2)}% is significantly above the UK average of 4.8%, indicating strong rental income relative to purchase price. This provides a substantial buffer against cost increases.`,
      metric: "Gross Yield",
      metricValue: `${financial.grossYield.toFixed(2)}%`,
      priority: priority++,
    });
  } else if (financial.grossYield >= 5.5) {
    recs.push({
      type: "positive",
      title: "Above-Average Gross Yield",
      detail: `At ${financial.grossYield.toFixed(2)}%, yield comfortably exceeds the UK average of 4.8%. Combined with responsible financing, this property has strong income generation potential.`,
      metric: "Gross Yield",
      metricValue: `${financial.grossYield.toFixed(2)}%`,
      priority: priority++,
    });
  }

  if (financial.monthlyCashFlow >= 300) {
    recs.push({
      type: "positive",
      title: "Strong Positive Cash Flow",
      detail: `Monthly cash flow of £${Math.round(financial.monthlyCashFlow)} provides a meaningful buffer against void periods, unexpected repairs, and future rate increases. Properties with 4+ months of cash flow reserve are considered robust.`,
      metric: "Monthly Cash Flow",
      metricValue: `£${Math.round(financial.monthlyCashFlow)}`,
      priority: priority++,
    });
  }

  if (postcode.priceGrowth5yr > 20) {
    recs.push({
      type: "positive",
      title: "Strong 5-Year Capital Growth Track Record",
      detail: `${postcode.district} has delivered ${postcode.priceGrowth5yr.toFixed(0)}% price growth over the past 5 years — significantly above the UK average of ~18%. Past performance is not a guarantee but indicates sustained demand fundamentals.`,
      metric: "5-Year Price Growth",
      metricValue: `${postcode.priceGrowth5yr.toFixed(0)}%`,
      priority: priority++,
    });
  }

  if (scoring.grade === "A+" || scoring.grade === "A") {
    recs.push({
      type: "positive",
      title: `Investment Grade: ${scoring.grade}`,
      detail: `This property scores ${scoring.overallScore.toFixed(0)}/100 overall — placing it in the top tier of investment-grade properties based on yield, cash flow, location, and risk profile.`,
      metric: "Investment Score",
      metricValue: `${scoring.overallScore.toFixed(0)}/100`,
      priority: priority++,
    });
  }

  // ── OPPORTUNITIES ─────────────────────────────────────────────────────────

  if (financial.cashOnCashReturn >= 8) {
    recs.push({
      type: "opportunity",
      title: "Strong Cash-on-Cash Return",
      detail: `Cash-on-cash return of ${financial.cashOnCashReturn.toFixed(2)}% on your invested capital compares favourably with equities, bonds, and savings accounts at current rates.`,
      metric: "Cash-on-Cash Return",
      metricValue: `${financial.cashOnCashReturn.toFixed(2)}%`,
      priority: priority++,
    });
  }

  if (postcode.rentalDemandScore > 70) {
    recs.push({
      type: "opportunity",
      title: "High Rental Demand Area",
      detail: `${postcode.district} has a rental demand score of ${postcode.rentalDemandScore}/100 — above the national median. This suggests lower void risk and potential to achieve asking rent quickly upon each tenancy change.`,
      metric: "Rental Demand Score",
      metricValue: `${postcode.rentalDemandScore}/100`,
      priority: priority++,
    });
  }

  if (financial.paybackPeriodYears < 20 && financial.paybackPeriodYears > 0) {
    recs.push({
      type: "opportunity",
      title: "Reasonable Payback Period",
      detail: `At current cash flows, you'll recover your total investment in approximately ${Math.round(financial.paybackPeriodYears)} years. This is considered competitive for UK BTL in current market conditions.`,
      metric: "Payback Period",
      metricValue: `${Math.round(financial.paybackPeriodYears)} years`,
      priority: priority++,
    });
  }

  // ── INFO ──────────────────────────────────────────────────────────────────

  recs.push({
    type: "info",
    title: "Stamp Duty Cost",
    detail: `SDLT of £${Math.round(financial.stampDuty).toLocaleString()} represents ${((financial.stampDuty / financial.purchasePrice) * 100).toFixed(1)}% of purchase price. As an additional property, the 3% surcharge applies. Consider this when calculating total acquisition cost and break-even timeline.`,
    metric: "SDLT",
    metricValue: `£${Math.round(financial.stampDuty).toLocaleString()}`,
    priority: priority++,
  });

  if (financial.equityAfter5Years > 0) {
    recs.push({
      type: "info",
      title: "Projected Equity After 5 Years",
      detail: `Assuming UK average appreciation of 3.2% per year, estimated equity of £${Math.round(financial.equityAfter5Years).toLocaleString()} after 5 years — combining mortgage repayment and capital growth.`,
      metric: "Equity (5yr projection)",
      metricValue: `£${Math.round(financial.equityAfter5Years).toLocaleString()}`,
      priority: priority++,
    });
  }

  return recs.sort((a, b) => a.priority - b.priority);
}
