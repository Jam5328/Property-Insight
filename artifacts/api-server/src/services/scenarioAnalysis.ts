/**
 * Scenario Analysis Service — Optimistic / Realistic / Worst-case modelling.
 * Models interest rate changes, rent changes, void periods, and appreciation.
 */

import { calculateFinancials, calculateStampDuty } from "./financialEngine.js";

export interface ScenarioInput {
  purchasePrice: number;
  deposit: number;
  monthlyRent: number;
  mortgageRate: number;
  mortgageTerm: number;
  currentMonthlyCashFlow: number;
  isAdditionalProperty?: boolean;
}

export interface ScenarioAssumptions {
  rentChange: number;
  interestRateChange: number;
  voidWeeks: number;
  appreciationRate: number;
  maintenanceCostMultiplier: number;
}

export interface ScenarioOutputs {
  monthlyRent: number;
  monthlyCashFlow: number;
  annualCashFlow: number;
  netYield: number;
  cashOnCashReturn: number;
  equityAfter5yr: number;
  equityAfter10yr: number;
  totalReturnAfter10yr: number;
}

export interface Scenario {
  label: string;
  assumptions: ScenarioAssumptions;
  outputs: ScenarioOutputs;
  viabilityRating: "excellent" | "good" | "marginal" | "poor" | "non-viable";
  warnings: string[];
}

export interface ScenarioResult {
  optimistic: Scenario;
  realistic: Scenario;
  pessimistic: Scenario;
}

function round(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 100) / 100;
}

function computeScenario(
  label: string,
  input: ScenarioInput,
  assumptions: ScenarioAssumptions,
): Scenario {
  const { purchasePrice, deposit, mortgageTerm, isAdditionalProperty = true } = input;

  const adjustedRent = input.monthlyRent * (1 + assumptions.rentChange / 100);
  const adjustedRate = Math.max(0, input.mortgageRate + assumptions.interestRateChange);

  const metrics = calculateFinancials({
    purchasePrice,
    monthlyRent: adjustedRent,
    deposit,
    mortgageRate: adjustedRate,
    mortgageTerm,
    isAdditionalProperty,
    voidPeriodWeeks: assumptions.voidWeeks,
    annualMaintenancePercent: 1.0 * assumptions.maintenanceCostMultiplier,
  });

  // Appreciation-based equity
  const loanAmount = purchasePrice - deposit;
  const appreciationFactor5yr = Math.pow(1 + assumptions.appreciationRate / 100, 5);
  const appreciationFactor10yr = Math.pow(1 + assumptions.appreciationRate / 100, 10);
  const value5yr = purchasePrice * appreciationFactor5yr;
  const value10yr = purchasePrice * appreciationFactor10yr;

  // Rough remaining loan estimate (simplified)
  const monthlyRate = adjustedRate / 100 / 12;
  const numPayments = mortgageTerm * 12;
  const monthlyPayment = metrics.monthlyMortgagePayment;

  const remainingAfter5yr =
    monthlyRate > 0
      ? loanAmount * Math.pow(1 + monthlyRate, 60) - monthlyPayment * ((Math.pow(1 + monthlyRate, 60) - 1) / monthlyRate)
      : Math.max(0, loanAmount - monthlyPayment * 60);

  const remainingAfter10yr =
    monthlyRate > 0
      ? loanAmount * Math.pow(1 + monthlyRate, 120) - monthlyPayment * ((Math.pow(1 + monthlyRate, 120) - 1) / monthlyRate)
      : Math.max(0, loanAmount - monthlyPayment * 120);

  const equityAfter5yr = Math.max(0, value5yr - Math.max(0, remainingAfter5yr));
  const equityAfter10yr = Math.max(0, value10yr - Math.max(0, remainingAfter10yr));

  const cashInvested = deposit + metrics.stampDuty + 2100; // Deposit + SDLT + fees
  const totalCashFlow10yr = metrics.annualCashFlow * 10;
  const totalReturnAfter10yr = equityAfter10yr - cashInvested + totalCashFlow10yr;

  const outputs: ScenarioOutputs = {
    monthlyRent: round(adjustedRent),
    monthlyCashFlow: round(metrics.monthlyCashFlow),
    annualCashFlow: round(metrics.annualCashFlow),
    netYield: round(metrics.netYield),
    cashOnCashReturn: round(metrics.cashOnCashReturn),
    equityAfter5yr: round(equityAfter5yr),
    equityAfter10yr: round(equityAfter10yr),
    totalReturnAfter10yr: round(totalReturnAfter10yr),
  };

  // Viability rating
  let viabilityRating: Scenario["viabilityRating"];
  if (metrics.monthlyCashFlow >= 300 && metrics.netYield >= 4) {
    viabilityRating = "excellent";
  } else if (metrics.monthlyCashFlow >= 100 && metrics.netYield >= 3) {
    viabilityRating = "good";
  } else if (metrics.monthlyCashFlow >= 0 && metrics.netYield >= 2) {
    viabilityRating = "marginal";
  } else if (metrics.monthlyCashFlow >= -200) {
    viabilityRating = "poor";
  } else {
    viabilityRating = "non-viable";
  }

  // Warnings
  const warnings: string[] = [];
  if (adjustedRate > 7) warnings.push(`Mortgage rate of ${adjustedRate.toFixed(1)}% would significantly stress cash flow.`);
  if (metrics.monthlyCashFlow < 0) warnings.push(`Negative cash flow of £${Math.abs(Math.round(metrics.monthlyCashFlow))}/month requires additional funding.`);
  if (assumptions.voidWeeks > 8) warnings.push(`${assumptions.voidWeeks} weeks void represents significant income loss.`);
  if (adjustedRent < input.monthlyRent * 0.85) warnings.push("Rent reduction greater than 15% may indicate distressed market conditions.");

  return {
    label,
    assumptions,
    outputs,
    viabilityRating,
    warnings,
  };
}

/**
 * Run full scenario analysis — optimistic, realistic, and pessimistic cases.
 */
export function runScenarioAnalysis(input: ScenarioInput): ScenarioResult {
  const optimisticAssumptions: ScenarioAssumptions = {
    rentChange: 5,
    interestRateChange: -0.5,
    voidWeeks: 1,
    appreciationRate: 5,
    maintenanceCostMultiplier: 0.8,
  };

  const realisticAssumptions: ScenarioAssumptions = {
    rentChange: 2,
    interestRateChange: 0,
    voidWeeks: 2,
    appreciationRate: 3.2,
    maintenanceCostMultiplier: 1.0,
  };

  const pessimisticAssumptions: ScenarioAssumptions = {
    rentChange: -8,
    interestRateChange: 2.5,
    voidWeeks: 8,
    appreciationRate: 0.5,
    maintenanceCostMultiplier: 1.5,
  };

  return {
    optimistic: computeScenario("Optimistic", input, optimisticAssumptions),
    realistic: computeScenario("Realistic", input, realisticAssumptions),
    pessimistic: computeScenario("Pessimistic (Stress Test)", input, pessimisticAssumptions),
  };
}
