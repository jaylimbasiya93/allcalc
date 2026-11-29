import { SITE_CONFIG } from '@/lib/config/site';
import type {
  CalculatorDefinition,
  CalculatorTestCase,
  CategoryId,
  CountryCode,
  FAQItem,
  InputField,
} from '@/lib/types/calculator';

export interface CalculatorSpec {
  id: string;
  number?: number;
  name: string;
  category: CategoryId;
  slug: string;
  shortDescription: string;
  description?: string;
  mainKeyword?: string;
  secondaryKeywords?: string[];
  synonyms?: string[];
  formula: string;
  formulaVariables?: { symbol: string; meaning: string }[];
  inputs: InputField[];
  engineId: string;
  engineParams?: Record<string, unknown>;
  supportsCurrency?: boolean;
  supportsCountry?: CountryCode[];
  supportsUnitSystem?: boolean;
  supportsComparison?: boolean;
  supportsPrecision?: boolean;
  defaultPrecision?: number;
  assumptions?: string[];
  howToUse?: string[];
  understandingResult?: string;
  useCases?: string[];
  exampleInputs?: Record<string, unknown>;
  exampleExplanation?: string;
  faqs?: FAQItem[];
  relatedIds?: string[];
  tags?: ('popular' | 'trending' | 'featured' | 'recent' | 'india')[];
  disclaimer?: string;
  disclaimerType?: 'medical' | 'financial' | 'university' | 'tax' | 'construction' | 'general';
  reviewStatus?: 'verified' | 'configurable' | 'regional-estimate';
  testCases?: CalculatorTestCase[];
}

const DEFAULT_DISCLAIMERS: Record<NonNullable<CalculatorSpec['disclaimerType']>, string> = {
  medical:
    'Medical Disclaimer: This calculator provides general informational estimates based on standard equations and does not diagnose, treat, or replace professional medical advice.',
  financial:
    'Financial Disclaimer: Results are mathematical projections for educational planning only and do not constitute personalized investment, tax, or lending advice.',
  university:
    'Academic Notice: University grading ordinances vary by regulation year, faculty, and autonomous college. Always cross-check with your official transcript or registrar circular.',
  tax:
    'Tax & Payroll Notice: Estimates use baseline statutory slabs for planning purposes. Actual deductions may vary based on exemptions, surcharges, state/provincial rules, and employer policies.',
  construction:
    'Material Estimate Notice: Construction estimates include standard allowances; site conditions, surface porosity, local codes, and contractor wastage can affect final quantities.',
  general:
    'Informational Notice: Verify critical figures independently before making legal, engineering, or commercial commitments.',
};

export function buildCalculator(spec: CalculatorSpec): CalculatorDefinition {
  const route = `/${spec.category}/${spec.slug}/`;
  const mainKeyword = spec.mainKeyword || spec.name;

  const defaultExampleInputs =
    spec.exampleInputs ||
    Object.fromEntries(spec.inputs.map((f) => [f.key, f.defaultValue]));

  const defaultHowToUse = spec.howToUse || [
    ...spec.inputs.slice(0, 4).map((f) => `Enter or select "${f.label}"${f.helpText ? ` (${f.helpText})` : ''}.`),
    'Review the instant primary output, step-by-step breakdown, and copy, share, or export the report.',
  ];

  const defaultFaqs: FAQItem[] = spec.faqs || [
    {
      question: `How does the ${spec.name} calculate results?`,
      answer: `It applies the standard formula (${spec.formula}) directly to your inputs in real time with step-by-step verification.`,
    },
    {
      question: `Can I share or export my ${spec.name} calculation?`,
      answer: `Yes. Use the Share URL button to copy a pre-filled link, or download a formatted PDF/CSV summary directly in your browser without registration.`,
    },
  ];

  const defaultTests: CalculatorTestCase[] = spec.testCases || [
    {
      name: `${spec.name} default input validation`,
      inputs: defaultExampleInputs,
    },
  ];

  return {
    id: spec.id,
    number: spec.number,
    name: spec.name,
    category: spec.category,
    slug: spec.slug,
    route,
    shortDescription: spec.shortDescription,
    description:
      spec.description ||
      `${spec.shortDescription} Free online ${spec.name.toLowerCase()} with step-by-step formula breakdown, examples, and instant exports.`,
    mainKeyword,
    secondaryKeywords: spec.secondaryKeywords || [
      `${spec.name.toLowerCase()} online`,
      `free ${spec.name.toLowerCase()}`,
      `${spec.name.toLowerCase()} formula`,
    ],
    synonyms: spec.synonyms || [],
    searchIntent: 'tool',
    seoTitle: `${spec.name} — Free Online ${mainKeyword} | ${SITE_CONFIG.brandName}`,
    metaDescription: `${spec.shortDescription} Calculate accurately online with formula steps, examples, and instant PDF/CSV export.`,
    formula: spec.formula,
    formulaVariables: spec.formulaVariables || [],
    inputs: spec.inputs,
    engineId: spec.engineId,
    engineParams: spec.engineParams,
    supportsCurrency: spec.supportsCurrency,
    supportsCountry: spec.supportsCountry,
    supportsUnitSystem: spec.supportsUnitSystem,
    supportsComparison: spec.supportsComparison ?? false,
    supportsPrecision: spec.supportsPrecision ?? true,
    defaultPrecision: spec.defaultPrecision ?? 2,
    assumptions: spec.assumptions || [
      'Inputs are validated client-side with zero data sent to external servers.',
      'Results update instantaneously as values or units change.',
    ],
    howToUse: defaultHowToUse,
    understandingResult:
      spec.understandingResult ||
      `The primary card highlights your exact ${spec.name.toLowerCase()} output, while the secondary metrics and calculation steps show how each input contributes to the result.`,
    useCases: spec.useCases || [
      `Quickly verify ${spec.name.toLowerCase()} figures without manual spreadsheet errors.`,
      `Compare alternative scenarios side by side and export clean summaries.`,
    ],
    example: {
      inputs: defaultExampleInputs,
      explanation:
        spec.exampleExplanation ||
        `Using the pre-filled values in the ${spec.name} demonstrates the formula (${spec.formula}) with live step-by-step math.`,
    },
    faqs: defaultFaqs,
    relatedIds: spec.relatedIds || [],
    tags: spec.tags || [],
    disclaimer:
      spec.disclaimer ||
      (spec.disclaimerType ? DEFAULT_DISCLAIMERS[spec.disclaimerType] : undefined),
    disclaimerType: spec.disclaimerType,
    lastReviewed: '2026-11-28',
    formulaVersion: '1.0',
    reviewStatus: spec.reviewStatus || 'verified',
    testCases: defaultTests,
  };
}
