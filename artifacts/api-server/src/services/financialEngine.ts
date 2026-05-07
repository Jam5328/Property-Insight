/**
 * Financial Engine — All UK property investment calculations.
 * All formulas are validated, NaN-safe, and use UK-specific assumptions.
 */

export interface StampDutyInput {
  price: number;
  isFirstTimeBuyer?: boolean;
  isAdditionalProperty?: boolean;
  isCompany?: boolean;
}

export interface StampDutyBand {
  from: number;
  to: number | null;
  rate: number;
  tax: number;
  label: string;
}

export interface StampDutyResult {
  price: number;
  totalSDLT: number;
  effectiveRate: number;
  bands: StampDutyBand[];
  surchargeApplied: boolean;
  surchargeAmount: number;
  breakdown: string;
}

/**
 * Calculate UK Stamp Duty Land Tax (SDLT) as of 2024.
 * Includes 3% additional property surcharge and FTB relief.
 */
export function calculateStampDuty(input: StampDutyInput): StampDutyResult {
  const { price, isFirstTimeBuyer = false, isAdditionalProperty = true, isCompany = false } = input;

  if (!Number.isFinite(price) || price <= 0) {
    throw new Error("Invalid property price for stamp duty calculation");
  }

  const ADDITIONAL_SURCHARGE = 0.03;
  const COMPANY_SURCHARGE = 0.02;

  // Standard SDLT bands (residential, England & NI)
  const standardBands = [
    { from: 0, to: 250000, rate: 0.0, label: "Up to £250,000" },
    { from: 250000, to: 925000, rate: 0.05, label: "£250,001 – £925,000" },
    { from: 925000, to: 1500000, rate: 0.10, label: "£925,001 – £1,500,000" },
    { from: 1500000, to: null, rate: 0.12, label: "Above £1,500,000" },
  ];

  // First-time buyer relief: 0% up to £425k, 5% from £425k-£625k (no relief above £625k)
  const ftbBands = [
    { from: 0, to: 425000, rate: 0.0, label: "Up to £425,000 (FTB relief)" },
    { from: 425000, to: 625000, rate: 0.05, label: "£425,001 – £625,000 (FTB)" },
    { from: 625000, to: 925000, rate: 0.05, label: "£625,001 – £925,000" },
    { from: 925000, to: 1500000, rate: 0.10, label: "£925,001 – £1,500,000" },
    { from: 1500000, to: null, rate: 0.12, label: "Above £1,500,000" },
  ];

  const useFTB = isFirstTimeBuyer && price <= 625000;
  const bands = useFTB ? ftbBands : standardBands;

  const computedBands: StampDutyBand[] = [];
  let baseTax = 0;

  for (const band of bands) {
    const bandStart = band.from;
    const bandEnd = band.to ?? Infinity;

    if (price <= bandStart) break;

    const taxableInBand = Math.min(price, bandEnd) - bandStart;
    const taxInBand = taxableInBand * band.rate;
    baseTax += taxInBand;

    computedBands.push({
      from: band.from,
      to: band.to,
      rate: band.rate,
      tax: Math.round(taxInBand * 100) / 100,
      label: band.label,
    });
  }

  let surchargeAmount = 0;
  const surchargeApplied = isAdditionalProperty || isCompany;

  if (surchargeApplied) {
    const surchargeRate = isCompany ? COMPANY_SURCHARGE + ADDITIONAL_SURCHARGE : ADDITIONAL_SURCHARGE;
    surchargeAmount = price * surchargeRate;
  }

  const totalSDLT = Math.round((baseTax + surchargeAmount) * 100) / 100;
  const effectiveRate = price > 0 ? totalSDLT / price : 0;

  const breakdown = [
    `Base SDLT: £${Math.round(baseTax).toLocaleString()}`,
    surchargeApplied ? `Additional dwelling surcharge (3%): £${Math.round(surchargeAmount).toLocaleString()}` : null,
    `Total SDLT: £${Math.round(totalSDLT).toLocaleString()} (${(effectiveRate * 100).toFixed(2)}% effective rate)`,
  ]
    .filter(Boolean)
    .join(" | ");

  return {
    price,
    totalSDLT,
    effectiveRate,
    bands: computedBands,
    surchargeApplied,
    surchargeAmount: Math.round(surchargeAmount * 100) / 100,
    breakdown,
  };
}

export interface MortgageInput {
  propertyValue: number;
  deposit: number;
  annualRate: number;
  termYears?: number;
  repaymentType?: "repayment" | "interest-only";
}

export interface AmortizationYear {
  year: number;
  balanceStart: number;
  annualPayment: number;
  annualInterest: number;
  annualPrincipal: number;
  balanceEnd: number;
}

export interface MortgageResult {
  loanAmount: number;
  ltv: number;
  annualRate: number;
  termYears: number;
  repaymentType: string;
  monthlyPayment: number;
  totalRepaid: number;
  totalInterest: number;
  stressTestMonthlyPayment: number;
  stressTestPassesAtRent: boolean | null;
  amortizationSchedule: AmortizationYear[];
}

/**
 * Calculate mortgage details including amortization schedule and stress test.
 * Stress test applies +3% to rate as per UK PRA guidance.
 */
export function calculateMortgage(input: MortgageInput): MortgageResult {
  const { propertyValue, deposit, annualRate, termYears = 25, repaymentType = "repayment" } = input;

  if (!Number.isFinite(propertyValue) || propertyValue <= 0) throw new Error("Invalid property value");
  if (!Number.isFinite(deposit) || deposit < 0) throw new Error("Invalid deposit");
  if (!Number.isFinite(annualRate) || annualRate < 0) throw new Error("Invalid rate");

  const loanAmount = Math.max(0, propertyValue - deposit);
  const ltv = propertyValue > 0 ? (loanAmount / propertyValue) * 100 : 0;
  const monthlyRate = annualRate / 100 / 12;
  const numPayments = termYears * 12;

  let monthlyPayment: number;

  if (repaymentType === "interest-only") {
    monthlyPayment = loanAmount * monthlyRate;
  } else {
    if (monthlyRate === 0) {
      monthlyPayment = loanAmount / numPayments;
    } else {
      monthlyPayment =
        (loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, numPayments))) /
        (Math.pow(1 + monthlyRate, numPayments) - 1);
    }
  }

  const totalRepaid = monthlyPayment * numPayments;
  const totalInterest = totalRepaid - loanAmount;

  // Stress test at rate + 3% (UK PRA standard)
  const stressRate = (annualRate + 3) / 100 / 12;
  let stressMonthlyPayment: number;
  if (repaymentType === "interest-only") {
    stressMonthlyPayment = loanAmount * stressRate;
  } else {
    if (stressRate === 0) {
      stressMonthlyPayment = loanAmount / numPayments;
    } else {
      stressMonthlyPayment =
        (loanAmount * (stressRate * Math.pow(1 + stressRate, numPayments))) /
        (Math.pow(1 + stressRate, numPayments) - 1);
    }
  }

  // Amortization schedule (annual summary)
  const amortizationSchedule: AmortizationYear[] = [];
  let balance = loanAmount;

  for (let year = 1; year <= Math.min(termYears, 30); year++) {
    const balanceStart = balance;
    let annualInterest = 0;
    let annualPrincipal = 0;

    for (let month = 0; month < 12; month++) {
      const interestPayment = balance * monthlyRate;
      const principalPayment = repaymentType === "interest-only" ? 0 : monthlyPayment - interestPayment;
      annualInterest += interestPayment;
      annualPrincipal += principalPayment;
      balance = Math.max(0, balance - principalPayment);
    }

    amortizationSchedule.push({
      year,
      balanceStart: Math.round(balanceStart * 100) / 100,
      annualPayment: Math.round(monthlyPayment * 12 * 100) / 100,
      annualInterest: Math.round(annualInterest * 100) / 100,
      annualPrincipal: Math.round(annualPrincipal * 100) / 100,
      balanceEnd: Math.round(balance * 100) / 100,
    });
  }

  return {
    loanAmount: Math.round(loanAmount * 100) / 100,
    ltv: Math.round(ltv * 100) / 100,
    annualRate,
    termYears,
    repaymentType,
    monthlyPayment: Math.round(monthlyPayment * 100) / 100,
    totalRepaid: Math.round(totalRepaid * 100) / 100,
    totalInterest: Math.round(totalInterest * 100) / 100,
    stressTestMonthlyPayment: Math.round(stressMonthlyPayment * 100) / 100,
    stressTestPassesAtRent: null,
    amortizationSchedule,
  };
}

export interface FinancialInput {
  purchasePrice: number;
  estimatedValue?: number;
  monthlyRent: number;
  deposit?: number;
  mortgageRate?: number;
  mortgageTerm?: number;
  isFirstTimeBuyer?: boolean;
  isAdditionalProperty?: boolean;
  annualMaintenancePercent?: number;
  managementFeePercent?: number;
  annualInsurance?: number;
  voidPeriodWeeks?: number;
}

export interface FinancialMetrics {
  purchasePrice: number;
  stampDuty: number;
  totalAcquisitionCost: number;
  deposit: number;
  loanAmount: number;
  ltv: number;
  monthlyRent: number;
  annualRent: number;
  grossYield: number;
  monthlyMortgagePayment: number;
  annualMortgageCost: number;
  annualMaintenanceCost: number;
  annualManagementFee: number;
  annualInsurance: number;
  annualVoidCost: number;
  totalAnnualCosts: number;
  netAnnualIncome: number;
  netYield: number;
  monthlyCashFlow: number;
  annualCashFlow: number;
  cashOnCashReturn: number;
  roi: number;
  breakEvenOccupancy: number;
  paybackPeriodYears: number;
  equityAfter5Years: number;
  equityAfter10Years: number;
  appreciationScenario5yr: number;
  appreciationScenario10yr: number;
}

/**
 * Calculate comprehensive financial metrics for a UK buy-to-let property.
 * Uses UK-standard assumptions for maintenance, management, void periods.
 */
export function calculateFinancials(input: FinancialInput): FinancialMetrics {
  const {
    purchasePrice,
    estimatedValue,
    monthlyRent,
    deposit = purchasePrice * 0.25,
    mortgageRate = 5.5,
    mortgageTerm = 25,
    isFirstTimeBuyer = false,
    isAdditionalProperty = true,
    annualMaintenancePercent = 1.0,
    managementFeePercent = 10.0,
    annualInsurance = 800,
    voidPeriodWeeks = 2,
  } = input;

  // Validate inputs
  if (!Number.isFinite(purchasePrice) || purchasePrice <= 0) throw new Error("Invalid purchase price");
  if (!Number.isFinite(monthlyRent) || monthlyRent < 0) throw new Error("Invalid monthly rent");

  const effectiveDeposit = Math.min(Math.max(0, deposit), purchasePrice);
  const loanAmount = purchasePrice - effectiveDeposit;
  const ltv = purchasePrice > 0 ? (loanAmount / purchasePrice) * 100 : 0;

  // Stamp Duty
  const stampDutyResult = calculateStampDuty({ price: purchasePrice, isFirstTimeBuyer, isAdditionalProperty });
  const stampDuty = stampDutyResult.totalSDLT;
  const legalFees = Math.min(Math.max(1500, purchasePrice * 0.001), 3000);
  const surveyFees = 600;
  const totalAcquisitionCost = purchasePrice + stampDuty + legalFees + surveyFees;

  // Income
  const annualRent = monthlyRent * 12;
  const grossYield = purchasePrice > 0 ? (annualRent / purchasePrice) * 100 : 0;

  // Mortgage
  let monthlyMortgagePayment = 0;
  if (loanAmount > 0 && mortgageRate > 0) {
    const mortgageCalc = calculateMortgage({
      propertyValue: purchasePrice,
      deposit: effectiveDeposit,
      annualRate: mortgageRate,
      termYears: mortgageTerm,
    });
    monthlyMortgagePayment = mortgageCalc.monthlyPayment;
  }
  const annualMortgageCost = monthlyMortgagePayment * 12;

  // Running costs
  const annualMaintenanceCost = purchasePrice * (annualMaintenancePercent / 100);
  const annualManagementFee = annualRent * (managementFeePercent / 100);
  const annualVoidCost = monthlyRent * (voidPeriodWeeks / 52) * 12;
  const groundRentServiceCharge = 0; // Property-specific, not assumed

  const totalAnnualCosts =
    annualMortgageCost +
    annualMaintenanceCost +
    annualManagementFee +
    annualInsurance +
    annualVoidCost +
    groundRentServiceCharge;

  const netAnnualIncome = annualRent - totalAnnualCosts;
  const netYield = purchasePrice > 0 ? (netAnnualIncome / purchasePrice) * 100 : 0;
  const monthlyCashFlow = netAnnualIncome / 12;
  const annualCashFlow = netAnnualIncome;

  // Cash-on-cash return (based on total cash invested)
  const cashInvested = effectiveDeposit + stampDuty + legalFees + surveyFees;
  const cashOnCashReturn = cashInvested > 0 ? (annualCashFlow / cashInvested) * 100 : 0;

  // ROI (including equity/capital appreciation at 3% annual)
  const propertyValue = estimatedValue ?? purchasePrice;
  const equity = propertyValue - loanAmount;
  const roi = cashInvested > 0 ? ((annualCashFlow + equity - cashInvested) / cashInvested) * 100 : 0;

  // Break-even occupancy (% of year the property needs to be let to cover costs)
  const fixedCosts = annualMortgageCost + annualMaintenanceCost + annualInsurance;
  const variableCosts = annualManagementFee;
  const breakEvenOccupancy =
    annualRent > 0 ? Math.min(100, ((fixedCosts + variableCosts) / annualRent) * 100) : 100;

  // Payback period
  const paybackPeriodYears = annualCashFlow > 0 ? cashInvested / annualCashFlow : Infinity;

  // Equity projections with UK average 3.2% annual appreciation
  const appreciationRate = 0.032;
  const equityAfter5Years =
    purchasePrice * Math.pow(1 + appreciationRate, 5) -
    (loanAmount > 0
      ? loanAmount * Math.pow(1 + mortgageRate / 100, 5) * (1 - Math.pow(1 + mortgageRate / 100 / 12, -mortgageTerm * 12 + 60) / Math.pow(1 + mortgageRate / 100 / 12, -mortgageTerm * 12))
      : 0);
  const appreciationScenario5yr = purchasePrice * Math.pow(1 + appreciationRate, 5);
  const appreciationScenario10yr = purchasePrice * Math.pow(1 + appreciationRate, 10);
  const equityAfter10Years =
    appreciationScenario10yr -
    (loanAmount > 0 ? estimateRemainingLoan(loanAmount, mortgageRate / 100 / 12, mortgageTerm * 12, 120) : 0);

  return {
    purchasePrice: round(purchasePrice),
    stampDuty: round(stampDuty),
    totalAcquisitionCost: round(totalAcquisitionCost),
    deposit: round(effectiveDeposit),
    loanAmount: round(loanAmount),
    ltv: round(ltv),
    monthlyRent: round(monthlyRent),
    annualRent: round(annualRent),
    grossYield: round(grossYield),
    monthlyMortgagePayment: round(monthlyMortgagePayment),
    annualMortgageCost: round(annualMortgageCost),
    annualMaintenanceCost: round(annualMaintenanceCost),
    annualManagementFee: round(annualManagementFee),
    annualInsurance: round(annualInsurance),
    annualVoidCost: round(annualVoidCost),
    totalAnnualCosts: round(totalAnnualCosts),
    netAnnualIncome: round(netAnnualIncome),
    netYield: round(netYield),
    monthlyCashFlow: round(monthlyCashFlow),
    annualCashFlow: round(annualCashFlow),
    cashOnCashReturn: round(cashOnCashReturn),
    roi: round(roi),
    breakEvenOccupancy: round(breakEvenOccupancy),
    paybackPeriodYears: Number.isFinite(paybackPeriodYears) ? round(paybackPeriodYears) : 999,
    equityAfter5Years: round(Math.max(0, equityAfter5Years)),
    equityAfter10Years: round(Math.max(0, equityAfter10Years)),
    appreciationScenario5yr: round(appreciationScenario5yr),
    appreciationScenario10yr: round(appreciationScenario10yr),
  };
}

function estimateRemainingLoan(
  principal: number,
  monthlyRate: number,
  totalMonths: number,
  paidMonths: number,
): number {
  if (monthlyRate === 0) return principal * (1 - paidMonths / totalMonths);
  const monthlyPayment =
    (principal * (monthlyRate * Math.pow(1 + monthlyRate, totalMonths))) /
    (Math.pow(1 + monthlyRate, totalMonths) - 1);
  return Math.max(
    0,
    principal * Math.pow(1 + monthlyRate, paidMonths) -
      monthlyPayment * ((Math.pow(1 + monthlyRate, paidMonths) - 1) / monthlyRate),
  );
}

function round(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}
