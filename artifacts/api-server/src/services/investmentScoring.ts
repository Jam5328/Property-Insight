/**
 * Investment Scoring Engine — Generates explainable investment scores.
 * Scores are derived from financial metrics and market data.
 * No fake certainty — all scores are explained with referenced calculations.
 */

export interface ScoringComponents {
  yieldQuality: number;
  cashFlowStrength: number;
  financingRisk: number;
  locationGrowth: number;
  rentalDemand: number;
  affordabilityRatio: number;
  downsideExposure: number;
}

export interface ScoringResult {
  overallScore: number;
  investmentScore: number;
  opportunityScore: number;
  riskScore: number;
  confidenceScore: number;
  grade: string;
  components: ScoringComponents;
  explanation: string[];
}

export interface ScoringInput {
  purchasePrice: number;
  estimatedValue?: number;
  monthlyRent: number;
  grossYield: number;
  netYield: number;
  cashOnCashReturn: number;
  monthlyCashFlow: number;
  ltv: number;
  postcode: string;
  propertyType: string;
  bedrooms: number;
  epcRating?: string | null;
  priceGrowth5yr?: number | null;
  rentalDemandScore?: number | null;
  comparablesSummary?: {
    averagePrice: number;
    marketTrend: string;
    priceChangePercent12m?: number | null;
  } | null;
  rentalSummary?: {
    averageRent: number;
    demandIndicator: string;
  } | null;
}

const GRADE_THRESHOLDS = [
  { min: 90, grade: "A+" },
  { min: 80, grade: "A" },
  { min: 70, grade: "B+" },
  { min: 60, grade: "B" },
  { min: 50, grade: "C+" },
  { min: 40, grade: "C" },
  { min: 30, grade: "D" },
  { min: 0, grade: "F" },
];

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Score yield quality (0-100).
 * UK BTL: <4% gross yield is poor, 5-7% is good, >8% is excellent.
 */
function scoreYieldQuality(grossYield: number, netYield: number): number {
  const grossScore = grossYield >= 8 ? 95 : grossYield >= 6 ? 80 : grossYield >= 5 ? 65 : grossYield >= 4 ? 45 : grossYield >= 3 ? 25 : 10;
  const netScore = netYield >= 6 ? 95 : netYield >= 4 ? 75 : netYield >= 3 ? 55 : netYield >= 2 ? 35 : netYield >= 1 ? 20 : 5;
  return clamp((grossScore * 0.4 + netScore * 0.6));
}

/**
 * Score cash flow strength (0-100).
 * Positive cash flow is essential for BTL; monthly flow vs mortgage payment ratio matters.
 */
function scoreCashFlowStrength(monthlyCashFlow: number, monthlyRent: number): number {
  if (monthlyRent <= 0) return 0;
  const cashFlowRatio = monthlyCashFlow / monthlyRent;
  if (cashFlowRatio >= 0.25) return 95;
  if (cashFlowRatio >= 0.15) return 80;
  if (cashFlowRatio >= 0.05) return 60;
  if (cashFlowRatio >= 0) return 40;
  if (cashFlowRatio >= -0.05) return 25;
  if (cashFlowRatio >= -0.15) return 15;
  return 5;
}

/**
 * Score financing risk (0-100, higher = lower risk).
 * LTV, interest rate coverage matter.
 */
function scoreFinancingRisk(ltv: number, cashOnCashReturn: number): number {
  const ltvScore = ltv <= 60 ? 95 : ltv <= 70 ? 80 : ltv <= 75 ? 65 : ltv <= 80 ? 45 : ltv <= 85 ? 25 : 10;
  const coverScore = cashOnCashReturn >= 8 ? 90 : cashOnCashReturn >= 5 ? 70 : cashOnCashReturn >= 0 ? 50 : cashOnCashReturn >= -5 ? 25 : 10;
  return clamp(ltvScore * 0.6 + coverScore * 0.4);
}

/**
 * Score location growth potential (0-100).
 * Based on 5yr price growth, market trend, and EPC rating.
 */
function scoreLocationGrowth(priceGrowth5yr: number | null | undefined, marketTrend: string | undefined, epcRating: string | null | undefined): number {
  let score = 50; // Neutral default

  if (priceGrowth5yr != null) {
    if (priceGrowth5yr >= 25) score = 90;
    else if (priceGrowth5yr >= 15) score = 75;
    else if (priceGrowth5yr >= 10) score = 60;
    else if (priceGrowth5yr >= 5) score = 50;
    else if (priceGrowth5yr >= 0) score = 35;
    else score = 20;
  }

  if (marketTrend === "rising") score = clamp(score + 10);
  else if (marketTrend === "falling") score = clamp(score - 15);

  // EPC adjustment — post-2025 UK regulations make low EPC a risk
  if (epcRating) {
    const epcBonus: Record<string, number> = { A: 8, B: 5, C: 2, D: 0, E: -5, F: -10, G: -15 };
    score = clamp(score + (epcBonus[epcRating.toUpperCase()] ?? 0));
  }

  return score;
}

/**
 * Score rental demand (0-100).
 * Based on demand indicator, supply/demand balance, average rent vs comparables.
 */
function scoreRentalDemand(
  rentalDemandScore: number | null | undefined,
  demandIndicator: string | undefined,
  monthlyRent: number,
  averageRent: number | undefined,
): number {
  let score = 50;

  if (rentalDemandScore != null) {
    score = clamp(rentalDemandScore);
  } else if (demandIndicator) {
    score = demandIndicator === "high" ? 80 : demandIndicator === "medium" ? 55 : 30;
  }

  // Rent vs comparables: if rent is below average, higher demand confidence
  if (averageRent && monthlyRent > 0) {
    const rentRatio = monthlyRent / averageRent;
    if (rentRatio < 0.9) score = clamp(score + 10); // Below average = easier to let
    else if (rentRatio > 1.1) score = clamp(score - 10); // Above average = harder to let
  }

  return score;
}

/**
 * Score affordability ratio (0-100).
 * Price-to-rent ratio — lower is better (30x or less is strong).
 */
function scoreAffordabilityRatio(purchasePrice: number, monthlyRent: number): number {
  if (monthlyRent <= 0) return 0;
  const priceToRent = purchasePrice / monthlyRent;
  if (priceToRent <= 100) return 95;
  if (priceToRent <= 150) return 80;
  if (priceToRent <= 200) return 65;
  if (priceToRent <= 250) return 50;
  if (priceToRent <= 300) return 35;
  if (priceToRent <= 350) return 20;
  return 10;
}

/**
 * Score downside exposure (0-100, higher = less exposure = better).
 * Based on equity buffer, positive cash flow margin, comparable price range.
 */
function scoreDownsideExposure(
  ltv: number,
  monthlyCashFlow: number,
  priceVsComparables: number | null,
): number {
  const equityBuffer = 100 - ltv; // Higher LTV = more exposure
  const equityScore = equityBuffer >= 40 ? 90 : equityBuffer >= 30 ? 75 : equityBuffer >= 25 ? 60 : equityBuffer >= 20 ? 45 : 25;
  const cashFlowBuffer = monthlyCashFlow >= 300 ? 90 : monthlyCashFlow >= 100 ? 70 : monthlyCashFlow >= 0 ? 50 : 20;

  let comparableScore = 50;
  if (priceVsComparables != null) {
    // Negative = buying below comparable average (good)
    if (priceVsComparables < -10) comparableScore = 90;
    else if (priceVsComparables < 0) comparableScore = 70;
    else if (priceVsComparables < 5) comparableScore = 55;
    else if (priceVsComparables < 15) comparableScore = 40;
    else comparableScore = 20;
  }

  return clamp(equityScore * 0.4 + cashFlowBuffer * 0.4 + comparableScore * 0.2);
}

/**
 * Determine confidence score based on data completeness.
 */
function calculateConfidence(input: ScoringInput): number {
  let confidence = 40; // Base confidence

  if (input.priceGrowth5yr != null) confidence += 15;
  if (input.rentalDemandScore != null) confidence += 15;
  if (input.comparablesSummary != null) confidence += 15;
  if (input.rentalSummary != null) confidence += 10;
  if (input.epcRating != null) confidence += 5;

  return clamp(confidence);
}

/**
 * Generate score-derived investment grade.
 */
function getGrade(score: number): string {
  const match = GRADE_THRESHOLDS.find((t) => score >= t.min);
  return match?.grade ?? "F";
}

/**
 * Generate human-readable explanations.
 */
function generateExplanations(input: ScoringInput, components: ScoringComponents): string[] {
  const explanations: string[] = [];

  if (input.grossYield >= 6) {
    explanations.push(`Strong gross yield of ${input.grossYield.toFixed(2)}% exceeds UK BTL average of 4–5%.`);
  } else if (input.grossYield < 4) {
    explanations.push(`Gross yield of ${input.grossYield.toFixed(2)}% is below the UK average — may not attract institutional buy-to-let interest.`);
  }

  if (input.monthlyCashFlow > 200) {
    explanations.push(`Positive monthly cash flow of £${Math.round(input.monthlyCashFlow)} provides a comfortable buffer against voids and repairs.`);
  } else if (input.monthlyCashFlow < 0) {
    explanations.push(`Negative monthly cash flow of £${Math.round(Math.abs(input.monthlyCashFlow))} means this property requires top-up funding from other income.`);
  }

  if (input.ltv > 75) {
    explanations.push(`High LTV of ${input.ltv.toFixed(1)}% increases financing risk and limits your equity buffer.`);
  }

  if (input.priceGrowth5yr != null) {
    if (input.priceGrowth5yr > 15) {
      explanations.push(`Strong 5-year price growth of ${input.priceGrowth5yr.toFixed(1)}% in this area indicates solid capital appreciation potential.`);
    } else if (input.priceGrowth5yr < 5) {
      explanations.push(`Modest 5-year price growth of ${input.priceGrowth5yr.toFixed(1)}% limits capital appreciation potential in this area.`);
    }
  }

  if (input.epcRating && ["F", "G"].includes(input.epcRating.toUpperCase())) {
    explanations.push(`EPC rating ${input.epcRating} is below the minimum C standard proposed by 2025 UK regulations — significant upgrade costs likely required.`);
  }

  if (input.cashOnCashReturn >= 8) {
    explanations.push(`Cash-on-cash return of ${input.cashOnCashReturn.toFixed(2)}% compares favourably with alternative investments.`);
  }

  return explanations;
}

/**
 * Main scoring function — produces all investment scores.
 */
export function scoreProperty(input: ScoringInput): ScoringResult {
  const priceVsComparables = input.comparablesSummary?.averagePrice
    ? ((input.purchasePrice - input.comparablesSummary.averagePrice) / input.comparablesSummary.averagePrice) * 100
    : null;

  const components: ScoringComponents = {
    yieldQuality: round(scoreYieldQuality(input.grossYield, input.netYield)),
    cashFlowStrength: round(scoreCashFlowStrength(input.monthlyCashFlow, input.monthlyRent)),
    financingRisk: round(scoreFinancingRisk(input.ltv, input.cashOnCashReturn)),
    locationGrowth: round(scoreLocationGrowth(input.priceGrowth5yr, input.comparablesSummary?.marketTrend, input.epcRating)),
    rentalDemand: round(scoreRentalDemand(input.rentalDemandScore, input.rentalSummary?.demandIndicator, input.monthlyRent, input.rentalSummary?.averageRent)),
    affordabilityRatio: round(scoreAffordabilityRatio(input.purchasePrice, input.monthlyRent)),
    downsideExposure: round(scoreDownsideExposure(input.ltv, input.monthlyCashFlow, priceVsComparables)),
  };

  // Weighted overall score
  const weights = {
    yieldQuality: 0.20,
    cashFlowStrength: 0.20,
    financingRisk: 0.15,
    locationGrowth: 0.15,
    rentalDemand: 0.15,
    affordabilityRatio: 0.10,
    downsideExposure: 0.05,
  };

  const overallScore = clamp(
    Object.entries(weights).reduce((sum, [key, weight]) => sum + components[key as keyof ScoringComponents] * weight, 0),
  );

  // Investment score (yield + cash flow focused)
  const investmentScore = clamp((components.yieldQuality * 0.5 + components.cashFlowStrength * 0.5));

  // Opportunity score (location + comparables focused)
  const opportunityScore = clamp((components.locationGrowth * 0.5 + components.affordabilityRatio * 0.3 + components.rentalDemand * 0.2));

  // Risk score (higher = more risk, inverted from financing + downside)
  const riskScore = clamp(100 - (components.financingRisk * 0.5 + components.downsideExposure * 0.5));

  const confidenceScore = calculateConfidence(input);
  const grade = getGrade(round(overallScore));
  const explanation = generateExplanations(input, components);

  return {
    overallScore: round(overallScore),
    investmentScore: round(investmentScore),
    opportunityScore: round(opportunityScore),
    riskScore: round(riskScore),
    confidenceScore: round(confidenceScore),
    grade,
    components,
    explanation,
  };
}
