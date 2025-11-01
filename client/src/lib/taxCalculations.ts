import type { TaxConfig } from "@shared/schema";

export interface LineItemInput {
  quantity: number;
  unitPrice: number;
}

export interface TaxBreakdown {
  [key: string]: number;
}

export interface CalculationResult {
  subtotal: number;
  taxAmount: number;
  total: number;
  taxBreakdown: TaxBreakdown;
}

export function calculatePreTaxMode(
  lineItems: LineItemInput[],
  taxConfigs: TaxConfig[]
): CalculationResult {
  const subtotal = lineItems.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );

  const enabledTaxes = taxConfigs.filter((tax) => tax.isEnabled);
  const taxBreakdown: TaxBreakdown = {};
  let taxAmount = 0;

  for (const tax of enabledTaxes) {
    const taxValue = (subtotal * parseFloat(tax.percentage)) / 100;
    taxBreakdown[tax.name] = Math.round(taxValue * 100) / 100;
    taxAmount += taxBreakdown[tax.name];
  }

  const total = subtotal + taxAmount;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    total: Math.round(total * 100) / 100,
    taxBreakdown,
  };
}

export function calculateInclusiveMode(
  totalInclusive: number,
  taxConfigs: TaxConfig[]
): CalculationResult {
  const enabledTaxes = taxConfigs.filter((tax) => tax.isEnabled);
  const totalTaxPercentage = enabledTaxes.reduce(
    (sum, tax) => sum + parseFloat(tax.percentage),
    0
  );

  const subtotal = totalInclusive / (1 + totalTaxPercentage / 100);
  const taxBreakdown: TaxBreakdown = {};
  let taxAmount = 0;

  for (const tax of enabledTaxes) {
    const taxValue = (subtotal * parseFloat(tax.percentage)) / 100;
    taxBreakdown[tax.name] = Math.round(taxValue * 100) / 100;
    taxAmount += taxBreakdown[tax.name];
  }

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    total: Math.round(totalInclusive * 100) / 100,
    taxBreakdown,
  };
}
