export const gradients = {
  hero: ['#312E81', '#6D28D9'] as const,
  income: ['#047857', '#10B981'] as const,
  purchases: ['#C2410C', '#F97316'] as const,
  wages: ['#1D4ED8', '#3B82F6'] as const,
  withdrawals: ['#6D28D9', '#A78BFA'] as const,
  netPositive: ['#065F46', '#059669'] as const,
  netNegative: ['#991B1B', '#EF4444'] as const,
  primary: ['#4C1D95', '#7C3AED'] as const,
  incomeForm: ['#052E16', '#14532D'] as const,
  purchasesForm: ['#431407', '#7C2D12'] as const,
  wagesForm: ['#172554', '#1E3A8A'] as const,
  withdrawalsForm: ['#2E1065', '#4C1D95'] as const,
} as const;

export type GradientKey = keyof typeof gradients;
