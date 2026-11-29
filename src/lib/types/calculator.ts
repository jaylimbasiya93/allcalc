export type CategoryId =
  | 'education'
  | 'finance'
  | 'loans'
  | 'business'
  | 'salary'
  | 'health'
  | 'daily-life'
  | 'construction'
  | 'shopping'
  | 'travel'
  | 'technology'
  | 'math'
  | 'date-time'
  | 'agriculture';

export type CountryCode = 'GLOBAL' | 'IN' | 'US' | 'GB' | 'CA' | 'AU';

export type CurrencyCode =
  | 'USD'
  | 'INR'
  | 'GBP'
  | 'EUR'
  | 'CAD'
  | 'AUD'
  | 'JPY'
  | 'SGD'
  | 'AED'
  | 'CHF';

export type UnitSystem = 'metric' | 'imperial';

export type InputFieldType =
  | 'number'
  | 'currency'
  | 'percentage'
  | 'date'
  | 'time'
  | 'select'
  | 'radio'
  | 'text'
  | 'boolean'
  | 'textarea'
  | 'repeater';

export interface SelectOption {
  label: string;
  value: string;
}

export interface RepeaterColumn {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select';
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: SelectOption[];
  defaultValue?: string | number;
}

export interface InputField {
  key: string;
  label: string;
  type: InputFieldType;
  defaultValue: string | number | boolean | Record<string, string | number>[];
  placeholder?: string;
  helpText?: string;
  min?: number;
  max?: number;
  step?: number;
  required?: boolean;
  suffix?: string;
  prefix?: string;
  options?: SelectOption[];
  unitOptions?: SelectOption[];
  unitKey?: string;
  defaultUnit?: string;
  columns?: RepeaterColumn[];
  showWhen?: {
    field: string;
    equals?: string | boolean | number;
    notEquals?: string | boolean | number;
  };
}

export interface ResultMetric {
  label: string;
  value: number | string;
  formatted: string;
  unit?: string;
  badge?: string;
  highlight?: boolean;
}

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
}

export interface ChartConfig {
  type: 'pie' | 'bar' | 'line' | 'area';
  title: string;
  xKey: string;
  data: Record<string, string | number>[];
  series: ChartSeries[];
}

export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
}

export interface ResultTable {
  title: string;
  columns: TableColumn[];
  rows: Record<string, string | number>[];
}

export interface CalculationOutput {
  primary: ResultMetric;
  secondary: ResultMetric[];
  steps: string[];
  formulaUsed?: string;
  chart?: ChartConfig;
  table?: ResultTable;
  warnings?: string[];
}

export interface CalculationContext {
  currency: CurrencyCode;
  country: CountryCode;
  unitSystem: UnitSystem;
  precision: number;
}

export interface CalculatorTestCase {
  name: string;
  inputs: Record<string, unknown>;
  context?: Partial<CalculationContext>;
  expectedPrimary?: number | string;
  tolerance?: number;
  expectError?: boolean;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export interface CalculatorDefinition {
  id: string;
  number?: number;
  name: string;
  category: CategoryId;
  slug: string;
  route: string;
  shortDescription: string;
  description: string;
  mainKeyword: string;
  secondaryKeywords: string[];
  synonyms: string[];
  searchIntent: 'informational' | 'transactional' | 'navigational' | 'tool';
  seoTitle: string;
  metaDescription: string;
  formula: string;
  formulaVariables: { symbol: string; meaning: string }[];
  inputs: InputField[];
  engineId: string;
  engineParams?: Record<string, unknown>;
  supportsCurrency?: boolean;
  supportsCountry?: CountryCode[];
  supportsUnitSystem?: boolean;
  supportsComparison?: boolean;
  supportsPrecision?: boolean;
  defaultPrecision?: number;
  assumptions: string[];
  howToUse: string[];
  understandingResult: string;
  useCases: string[];
  example: {
    inputs: Record<string, unknown>;
    explanation: string;
  };
  faqs: FAQItem[];
  relatedIds: string[];
  tags?: ('popular' | 'trending' | 'featured' | 'recent' | 'india')[];
  disclaimer?: string;
  disclaimerType?: 'medical' | 'financial' | 'university' | 'tax' | 'construction' | 'general';
  lastReviewed: string;
  formulaVersion: string;
  reviewStatus: 'verified' | 'configurable' | 'regional-estimate';
  testCases: CalculatorTestCase[];
}

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  slug: string;
  description: string;
  seoTitle: string;
  metaDescription: string;
  iconName: string;
  accentColor: string;
}
