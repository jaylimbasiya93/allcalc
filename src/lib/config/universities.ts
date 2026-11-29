export interface UniversityScheme {
  id: string;
  university: string;
  schemeName: string;
  scale: number; // e.g., 10 or 4
  multiplier: number; // e.g., 10, 9.5, 8.9
  offset: number; // e.g., -0.5 for GTU (CPI - 0.5)*10 = CPI*10 - 5, or -0.75 for VTU old
  formulaText: string;
  applicableNotes: string;
  status: 'official-guideline' | 'configurable-estimate';
}

export const UNIVERSITY_SCHEMES: Record<string, UniversityScheme> = {
  cbse_10: {
    id: 'cbse_10',
    university: 'Standard 10-Point (× 9.5)',
    schemeName: 'CBSE / Standard 9.5 Multiplier',
    scale: 10,
    multiplier: 9.5,
    offset: 0,
    formulaText: 'Percentage = CGPA × 9.5',
    applicableNotes: 'Widely used for CBSE 10-point grading and many Indian boards.',
    status: 'official-guideline',
  },
  ugc_10: {
    id: 'ugc_10',
    university: 'Standard 10-Point (× 10)',
    schemeName: 'Direct 10-Point Scale (NEP / CBCS)',
    scale: 10,
    multiplier: 10,
    offset: 0,
    formulaText: 'Percentage = CGPA × 10',
    applicableNotes: 'Common in modern CBCS/NEP 2020 10-point university regulations.',
    status: 'official-guideline',
  },
  gtu_cpi: {
    id: 'gtu_cpi',
    university: 'GTU (Gujarat Technological University)',
    schemeName: 'GTU CPI / CGPA Conversion Formula',
    scale: 10,
    multiplier: 10,
    offset: -5,
    formulaText: 'Percentage = (CPI - 0.5) × 10',
    applicableNotes:
      'GTU official conversion formula for CPI/CGPA on a 10-point scale: (CPI - 0.5) × 10. Verify your specific degree circular if enrolled under older or specialized programs.',
    status: 'official-guideline',
  },
  vnsgu: {
    id: 'vnsgu',
    university: 'VNSGU (Veer Narmad South Gujarat University)',
    schemeName: 'VNSGU Configurable Scheme (10-Point)',
    scale: 10,
    multiplier: 10,
    offset: 0,
    formulaText: 'Percentage = CGPA × Multiplier + Offset (Check University Ordinance)',
    applicableNotes:
      'VNSGU grading ordinances vary across faculties (Commerce, Arts, Science, Engineering, CBCS vs NEP 2020). Some VNSGU transcripts specify CGPA × 10 while older ordinances or external equivalency use (CGPA - 0.5) × 10 or CGPA × 9.5. Select your transcript rule or enter a custom multiplier below.',
    status: 'configurable-estimate',
  },
  mumbai_10: {
    id: 'mumbai_10',
    university: 'University of Mumbai',
    schemeName: 'MU 10-Point CBCS Formula (7.1 × CGPA + 11)',
    scale: 10,
    multiplier: 7.1,
    offset: 11,
    formulaText: 'Percentage = (7.1 × CGPA) + 11',
    applicableNotes:
      'Used in University of Mumbai 10-point Choice Based Credit System circulars (e.g., Engineering/Science/Commerce CBCS). Note: Older 7-point schemes used a different table.',
    status: 'official-guideline',
  },
  sppu_pune: {
    id: 'sppu_pune',
    university: 'SPPU (Savitribai Phule Pune University)',
    schemeName: 'SPPU CGPA × 8.9 (or Faculty Circular)',
    scale: 10,
    multiplier: 8.9,
    offset: 0,
    formulaText: 'Percentage = CGPA × 8.9 (2015/2019 pattern varies by grade band)',
    applicableNotes:
      'SPPU Engineering/Science circulars commonly apply CGPA × 8.9 or grade-band piecewise formulas (e.g., 2019 credit pattern). Check your marksheet back-page for your exact pattern.',
    status: 'configurable-estimate',
  },
  anna_10: {
    id: 'anna_10',
    university: 'Anna University',
    schemeName: 'Anna University 10-Point (CGPA × 10)',
    scale: 10,
    multiplier: 10,
    offset: 0,
    formulaText: 'Percentage = CGPA × 10',
    applicableNotes:
      'Anna University R2017/R2021 regulations convert CGPA on a 10-point scale using CGPA × 10 for equivalency.',
    status: 'official-guideline',
  },
  vtu_2021: {
    id: 'vtu_2021',
    university: 'VTU (Visvesvaraya Technological University)',
    schemeName: 'VTU 2021 Scheme (CGPA × 10)',
    scale: 10,
    multiplier: 10,
    offset: 0,
    formulaText: 'Percentage = CGPA × 10 (2021 Scheme) | (CGPA - 0.75) × 10 (2015/2018 Scheme)',
    applicableNotes:
      'VTU updated its conversion from (CGPA - 0.75) × 10 (2015/2017/2018 schemes) to CGPA × 10 for newer schemes. Choose your admission scheme in the selector.',
    status: 'official-guideline',
  },
  vtu_2018: {
    id: 'vtu_2018',
    university: 'VTU (2015 / 2018 Scheme)',
    schemeName: 'VTU Legacy CBCS ((CGPA - 0.75) × 10)',
    scale: 10,
    multiplier: 10,
    offset: -7.5,
    formulaText: 'Percentage = (CGPA - 0.75) × 10',
    applicableNotes:
      'Applicable to VTU 2015, 2017, and 2018 CBCS regulations prior to the 2021 scheme update.',
    status: 'official-guideline',
  },
  du_nep: {
    id: 'du_nep',
    university: 'University of Delhi (DU)',
    schemeName: 'DU CBCS (× 9.5) / UGCF NEP (× 10)',
    scale: 10,
    multiplier: 9.5,
    offset: 0,
    formulaText: 'Percentage = CGPA × 9.5 (CBCS) or CGPA × 10 (NEP UGCF)',
    applicableNotes:
      'Delhi University CBCS batches use CGPA × 9.5; NEP 2020 UGCF batches (from 2022-23) use CGPA × 10. Select your batch regulation.',
    status: 'official-guideline',
  },
};
