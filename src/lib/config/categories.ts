import type { CategoryId, CategoryMeta } from '@/lib/types/calculator';

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'education',
    name: 'Education & Students',
    slug: 'education',
    description:
      'CGPA, SGPA, GPA, percentage converters, attendance trackers, grade estimators, study planners, and verified university grading calculators.',
    seoTitle: 'Education & Student Calculators — GPA, CGPA, Percentage & Attendance',
    metaDescription:
      'Free online calculators for students and teachers: CGPA to percentage, GPA, SGPA, attendance shortage, final exam grades, VNSGU, GTU, VTU, Mumbai & Anna University converters.',
    iconName: 'GraduationCap',
    accentColor: 'blue',
  },
  {
    id: 'finance',
    name: 'Personal Finance',
    slug: 'finance',
    description:
      'Compound interest, SIP, lump sum, FD, RD, retirement, FIRE, inflation, stock average, dividend yield, net worth, and savings calculators.',
    seoTitle: 'Personal Finance Calculators — SIP, Compound Interest, FIRE & Savings',
    metaDescription:
      'Plan wealth with free personal finance calculators: SIP returns, compound interest, retirement corpus, FIRE, inflation purchasing power, FD, RD, and budget planners.',
    iconName: 'Wallet',
    accentColor: 'teal',
  },
  {
    id: 'loans',
    name: 'Loans & EMI',
    slug: 'loans',
    description:
      'EMI, home loan, mortgage, car loan, personal loan, amortization schedules, prepayment savings, refinancing, and debt payoff calculators.',
    seoTitle: 'Loan & EMI Calculators — Mortgage, Home Loan & Amortization',
    metaDescription:
      'Calculate monthly EMI, total interest, and full amortization schedules for home loans, mortgages, car loans, personal loans, and early prepayments.',
    iconName: 'Landmark',
    accentColor: 'indigo',
  },
  {
    id: 'business',
    name: 'Business & Accounting',
    slug: 'business',
    description:
      'Profit margin, markup, break-even, EBITDA, CAC/LTV, GST, VAT, sales tax, working capital, and financial ratio calculators.',
    seoTitle: 'Business & Accounting Calculators — Profit Margin, GST, ROI & Ratios',
    metaDescription:
      'Essential business and accounting calculators: profit margin, markup, break-even point, GST inclusive/exclusive, VAT, EBITDA, CAC, LTV, and financial ratios.',
    iconName: 'Briefcase',
    accentColor: 'sky',
  },
  {
    id: 'salary',
    name: 'Salary & Employment',
    slug: 'salary',
    description:
      'Take-home salary, CTC to in-hand, hourly to annual salary, overtime, gratuity, EPF, HRA, notice period, and multi-country payroll calculators.',
    seoTitle: 'Salary & Payroll Calculators — CTC to In-Hand, Take Home, PF & Tax',
    metaDescription:
      'Estimate take-home pay, CTC to in-hand salary, hourly wages, overtime, gratuity, provident fund, HRA, and localized payroll taxes for India, US, UK, Canada & Australia.',
    iconName: 'BadgeDollarSign',
    accentColor: 'emerald',
  },
  {
    id: 'health',
    name: 'Health & Fitness',
    slug: 'health',
    description:
      'BMI, BMR, TDEE, daily calories, macros, body fat, running pace, one-rep max, hydration, sleep cycles, and pregnancy due date calculators.',
    seoTitle: 'Health & Fitness Calculators — BMI, TDEE, Calories, Macros & Pace',
    metaDescription:
      'Evidence-based health and fitness calculators with metric and imperial units: BMI, BMR, TDEE, calorie deficit, macros, body fat, running pace, and pregnancy dates.',
    iconName: 'HeartPulse',
    accentColor: 'rose',
  },
  {
    id: 'daily-life',
    name: 'Daily Life',
    slug: 'daily-life',
    description:
      'Age, date difference, percentage change, fractions, ratios, electricity bills, household budgets, tips, and everyday utility calculators.',
    seoTitle: 'Daily Life Calculators — Age, Percentages, Bills, Fractions & Ratios',
    metaDescription:
      'Fast everyday calculators for age, date differences, percentage change, fractions, electricity bills, discounts, unit prices, and household expenses.',
    iconName: 'Sparkles',
    accentColor: 'amber',
  },
  {
    id: 'construction',
    name: 'Home & Construction',
    slug: 'construction',
    description:
      'Paint, concrete, cement, bricks, tiles, flooring, roofing, gravel, wallpaper, stairs, drywall, area, volume, and solar savings calculators.',
    seoTitle: 'Home & Construction Calculators — Paint, Concrete, Tiles, Bricks & Area',
    metaDescription:
      'Estimate construction materials with wastage buffers: paint, concrete, cement, bricks, tiles, flooring, roofing, stairs, drywall, and land area converters.',
    iconName: 'Hammer',
    accentColor: 'orange',
  },
  {
    id: 'shopping',
    name: 'Shopping & Retail',
    slug: 'shopping',
    description:
      'Discounts, BOGO deals, cashback, unit price comparisons, VAT inclusive/exclusive prices, shipping costs, and retail margin calculators.',
    seoTitle: 'Shopping & Discount Calculators — Sale Price, BOGO, Unit Cost & Tax',
    metaDescription:
      'Compare deals and prices instantly with shopping calculators for discounts, BOGO offers, unit cost per weight/volume, cashback, VAT, and purchase budgets.',
    iconName: 'ShoppingBag',
    accentColor: 'violet',
  },
  {
    id: 'travel',
    name: 'Travel & Automotive',
    slug: 'travel',
    description:
      'Fuel cost, mileage, EV vs petrol savings, road trip budgets, speed, flight duration, vehicle depreciation, and tyre size calculators.',
    seoTitle: 'Travel & Automotive Calculators — Fuel Cost, Mileage, EV & Trip Budget',
    metaDescription:
      'Plan trips and vehicle expenses with fuel cost, MPG/km-L converters, EV charging vs petrol comparisons, road trip budgets, speed, and tyre size calculators.',
    iconName: 'Car',
    accentColor: 'cyan',
  },
  {
    id: 'technology',
    name: 'Technology & Computing',
    slug: 'technology',
    description:
      'IP subnetting, CIDR, binary/hex converters, bandwidth, download time, PPI/DPI, aspect ratio, file sizes, Unix timestamps, and Big-O tools.',
    seoTitle: 'Technology & Developer Calculators — Subnet, CIDR, Binary & Bandwidth',
    metaDescription:
      'Accurate computing and networking calculators: IPv4 subnetting, CIDR, binary/hex converters, download time, storage units, PPI/DPI, bitrate, and Unix timestamps.',
    iconName: 'Cpu',
    accentColor: 'slate',
  },
  {
    id: 'math',
    name: 'Mathematics & Science',
    slug: 'math',
    description:
      'Scientific calculator, quadratic equations, logarithms, statistics, standard deviation, z-score, p-value, geometry, trigonometry, and physics.',
    seoTitle: 'Math & Science Calculators — Algebra, Statistics, Geometry & Physics',
    metaDescription:
      'Solve math and science problems step-by-step: scientific calculator, quadratic solver, GCD/LCM, permutations, standard deviation, z-score, triangle & physics formulas.',
    iconName: 'Sigma',
    accentColor: 'purple',
  },
  {
    id: 'date-time',
    name: 'Date & Time',
    slug: 'date-time',
    description:
      'Date arithmetic, business days, time zone conversions, Unix timestamps, leap years, week numbers, fiscal years, and duration calculators.',
    seoTitle: 'Date & Time Calculators — Duration, Workdays, Time Zones & Unix Time',
    metaDescription:
      'Calculate days between dates, workdays, time durations, UTC/time zones, Unix timestamps, leap years, fiscal years, and exact age on any target date.',
    iconName: 'Clock',
    accentColor: 'blue',
  },
  {
    id: 'agriculture',
    name: 'Agriculture & Environment',
    slug: 'agriculture',
    description:
      'Land measurement, acre-to-hectare, crop yield, seed rate, fertilizer, irrigation, water tank volume, solar output, wind power, and carbon footprint.',
    seoTitle: 'Agriculture & Environment Calculators — Land Area, Crop Yield & Solar',
    metaDescription:
      'Practical farming and sustainability calculators: land measurement, acre/hectare/bigha conversions, crop yield, seed rate, fertilizer, irrigation, solar & carbon footprint.',
    iconName: 'Sprout',
    accentColor: 'green',
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<CategoryId, CategoryMeta>;
