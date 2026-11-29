import type { InputField } from '@/lib/types/calculator';

export const PRESET_INPUTS = {
  percentage: (obtainedLabel = 'Marks Obtained', totalLabel = 'Total Marks', defObtained = 425, defTotal = 500): InputField[] => [
    { key: 'obtained', label: obtainedLabel, type: 'number', defaultValue: defObtained, min: 0, step: 0.5 },
    { key: 'total', label: totalLabel, type: 'number', defaultValue: defTotal, min: 1, step: 0.5 },
  ],

  cgpaSubjects: (scale = 10, itemLabel = 'Subject'): InputField[] => [
    {
      key: 'scale',
      label: 'Grading Scale',
      type: 'select',
      defaultValue: String(scale),
      options: [
        { label: '10.0 Scale', value: '10' },
        { label: '4.0 Scale', value: '4' },
        { label: '5.0 Scale', value: '5' },
      ],
    },
    {
      key: 'items',
      label: `${itemLabel}s & Credits`,
      type: 'repeater',
      defaultValue:
        scale === 4
          ? [
              { name: `${itemLabel} 1`, credits: 4, grade: 3.7 },
              { name: `${itemLabel} 2`, credits: 3, grade: 3.3 },
              { name: `${itemLabel} 3`, credits: 3, grade: 4.0 },
              { name: `${itemLabel} 4`, credits: 4, grade: 3.5 },
            ]
          : [
              { name: `${itemLabel} 1`, credits: 4, grade: 9 },
              { name: `${itemLabel} 2`, credits: 4, grade: 8 },
              { name: `${itemLabel} 3`, credits: 3, grade: 9 },
              { name: `${itemLabel} 4`, credits: 3, grade: 8.5 },
            ],
      columns: [
        { key: 'name', label: itemLabel, type: 'text', placeholder: `${itemLabel} name` },
        { key: 'credits', label: 'Credits', type: 'number', min: 0.5, max: 30, step: 0.5, defaultValue: 3 },
        { key: 'grade', label: 'Grade Pt', type: 'number', min: 0, max: 10, step: 0.01, defaultValue: scale === 4 ? 3.5 : 8.5 },
      ],
    },
  ],

  attendance: (defTarget = 75): InputField[] => [
    { key: 'attended', label: 'Classes Attended', type: 'number', defaultValue: 42, min: 0, step: 1 },
    { key: 'total', label: 'Total Classes Held', type: 'number', defaultValue: 60, min: 1, step: 1 },
    { key: 'targetPct', label: 'Required Attendance (%)', type: 'percentage', defaultValue: defTarget, min: 1, max: 99, step: 0.5 },
  ],

  compoundInterest: (defP = 10000, defR = 8, defY = 10, defMonthly = 0): InputField[] => [
    { key: 'principal', label: 'Principal Amount', type: 'currency', defaultValue: defP, min: 0, step: 100 },
    { key: 'rate', label: 'Annual Interest Rate (%)', type: 'percentage', defaultValue: defR, min: 0, max: 100, step: 0.1 },
    { key: 'years', label: 'Time Period (Years)', type: 'number', defaultValue: defY, min: 0.1, max: 80, step: 0.5 },
    {
      key: 'compounding',
      label: 'Compounding Frequency',
      type: 'select',
      defaultValue: '12',
      options: [
        { label: 'Annually (1×/yr)', value: '1' },
        { label: 'Semi-Annually (2×/yr)', value: '2' },
        { label: 'Quarterly (4×/yr)', value: '4' },
        { label: 'Monthly (12×/yr)', value: '12' },
        { label: 'Daily (365×/yr)', value: '365' },
      ],
    },
    { key: 'monthlyContribution', label: 'Monthly Contribution (Optional)', type: 'currency', defaultValue: defMonthly, min: 0, step: 50 },
  ],

  sip: (defMonthly = 5000, defRate = 12, defYears = 10, withStepUp = true): InputField[] => [
    { key: 'monthlyInvestment', label: 'Monthly Investment', type: 'currency', defaultValue: defMonthly, min: 1, step: 100 },
    { key: 'rate', label: 'Expected Annual Return (%)', type: 'percentage', defaultValue: defRate, min: 0, max: 60, step: 0.25 },
    { key: 'years', label: 'Investment Duration (Years)', type: 'number', defaultValue: defYears, min: 0.5, max: 60, step: 1 },
    ...(withStepUp ? [{ key: 'stepUp', label: 'Annual Step-Up (%)', type: 'percentage' as const, defaultValue: 0, min: 0, max: 50, step: 1 }] : []),
  ],

  loanEmi: (defPrincipal = 250000, defRate = 8.5, defYears = 20, withPrepay = false): InputField[] => [
    { key: 'principal', label: 'Loan Principal Amount', type: 'currency', defaultValue: defPrincipal, min: 1, step: 1000 },
    { key: 'rate', label: 'Annual Interest Rate (%)', type: 'percentage', defaultValue: defRate, min: 0, max: 60, step: 0.05 },
    { key: 'years', label: 'Loan Tenure (Years)', type: 'number', defaultValue: defYears, min: 0.5, max: 40, step: 0.5 },
    ...(withPrepay ? [{ key: 'extraMonthly', label: 'Extra Monthly Prepayment', type: 'currency' as const, defaultValue: 200, min: 0, step: 50 }] : []),
  ],

  bmi: (): InputField[] => [
    {
      key: 'weightUnit',
      label: 'Weight Unit',
      type: 'select',
      defaultValue: 'kg',
      options: [
        { label: 'Kilograms (kg)', value: 'kg' },
        { label: 'Pounds (lb)', value: 'lb' },
      ],
    },
    { key: 'weight', label: 'Weight', type: 'number', defaultValue: 70, min: 10, max: 400, step: 0.1 },
    {
      key: 'heightUnit',
      label: 'Height Unit',
      type: 'select',
      defaultValue: 'cm',
      options: [
        { label: 'Centimeters (cm)', value: 'cm' },
        { label: 'Meters (m)', value: 'm' },
        { label: 'Inches (in)', value: 'in' },
        { label: 'Feet + Inches', value: 'ft_in' },
      ],
    },
    { key: 'height', label: 'Height', type: 'number', defaultValue: 175, min: 1, max: 300, step: 0.5, showWhen: { field: 'heightUnit', notEquals: 'ft_in' } },
    { key: 'heightFt', label: 'Height (Feet)', type: 'number', defaultValue: 5, min: 1, max: 8, step: 1, showWhen: { field: 'heightUnit', equals: 'ft_in' } },
    { key: 'heightIn', label: 'Height (Inches)', type: 'number', defaultValue: 9, min: 0, max: 11.9, step: 0.5, showWhen: { field: 'heightUnit', equals: 'ft_in' } },
  ],

  tdee: (): InputField[] => [
    {
      key: 'sex',
      label: 'Biological Sex (for BMR equation)',
      type: 'radio',
      defaultValue: 'male',
      options: [
        { label: 'Male', value: 'male' },
        { label: 'Female', value: 'female' },
      ],
    },
    { key: 'age', label: 'Age (Years)', type: 'number', defaultValue: 28, min: 12, max: 100, step: 1 },
    {
      key: 'weightUnit',
      label: 'Weight Unit',
      type: 'select',
      defaultValue: 'kg',
      options: [
        { label: 'Kilograms (kg)', value: 'kg' },
        { label: 'Pounds (lb)', value: 'lb' },
      ],
    },
    { key: 'weight', label: 'Weight', type: 'number', defaultValue: 72, min: 20, max: 350, step: 0.5 },
    {
      key: 'heightUnit',
      label: 'Height Unit',
      type: 'select',
      defaultValue: 'cm',
      options: [
        { label: 'Centimeters (cm)', value: 'cm' },
        { label: 'Inches (in)', value: 'in' },
      ],
    },
    { key: 'height', label: 'Height', type: 'number', defaultValue: 175, min: 50, max: 260, step: 0.5 },
    {
      key: 'activity',
      label: 'Activity Level',
      type: 'select',
      defaultValue: '1.55',
      options: [
        { label: 'Sedentary (Desk job, little exercise)', value: '1.2' },
        { label: 'Lightly Active (1–3 days/wk)', value: '1.375' },
        { label: 'Moderately Active (3–5 days/wk)', value: '1.55' },
        { label: 'Very Active (6–7 days/wk)', value: '1.725' },
        { label: 'Athlete / Physical Labor (2×/day)', value: '1.9' },
      ],
    },
  ],

  datePair: (startLabel = 'Start Date', endLabel = 'End Date', defStart = '2026-01-01', defEnd = '2026-12-31'): InputField[] => [
    { key: 'startDate', label: startLabel, type: 'date', defaultValue: defStart },
    { key: 'endDate', label: endLabel, type: 'date', defaultValue: defEnd },
  ],

  gstVat: (defaultRate = 18, defaultMode = 'exclusive'): InputField[] => [
    { key: 'amount', label: 'Amount', type: 'currency', defaultValue: 1000, min: 0, step: 10 },
    { key: 'taxRate', label: 'Tax Rate (%)', type: 'percentage', defaultValue: defaultRate, min: 0, max: 100, step: 0.25 },
    {
      key: 'mode',
      label: 'Calculation Mode',
      type: 'radio',
      defaultValue: defaultMode,
      options: [
        { label: 'Tax Exclusive (Add Tax)', value: 'exclusive' },
        { label: 'Tax Inclusive (Extract Tax)', value: 'inclusive' },
      ],
    },
  ],

  numberList: (def = '12, 18, 24, 30, 36'): InputField[] => [
    { key: 'numbers', label: 'Numbers (comma or space separated)', type: 'textarea', defaultValue: def, placeholder: 'e.g. 10, 20, 30, 40' },
  ],
};
