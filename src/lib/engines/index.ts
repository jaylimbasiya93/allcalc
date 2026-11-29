import type { CalculationContext, CalculationOutput, CalculatorDefinition } from '@/lib/types/calculator';
import { CalculationError } from './helpers';
import { runEducationEngine } from './education';
import { runFinanceEngine } from './finance';
import { runLoanEngine } from './loans';
import { runBusinessEngine } from './business';
import { runSalaryEngine } from './salary';
import { runHealthEngine } from './health';
import { runDailyLifeEngine } from './daily-life';
import { runConstructionEngine } from './construction';
import { runShoppingTravelEngine } from './shopping-travel';
import { runTechMathDtAgriEngine } from './tech-math-dt-agri';

export { CalculationError };

export function runCalculation(
  calculator: CalculatorDefinition,
  inputs: Record<string, unknown>,
  context: CalculationContext
): CalculationOutput {
  const { engineId, engineParams = {} } = calculator;

  if (engineId.startsWith('edu_')) {
    return runEducationEngine(engineId, inputs, context, engineParams);
  }
  if (engineId.startsWith('fin_')) {
    return runFinanceEngine(engineId, inputs, context, engineParams);
  }
  if (engineId.startsWith('loan_')) {
    return runLoanEngine(engineId, inputs, context, engineParams);
  }
  if (engineId.startsWith('biz_')) {
    return runBusinessEngine(engineId, inputs, context, engineParams);
  }
  if (engineId.startsWith('sal_')) {
    return runSalaryEngine(engineId, inputs, context, engineParams);
  }
  if (engineId.startsWith('hlth_')) {
    return runHealthEngine(engineId, inputs, context, engineParams);
  }
  if (engineId.startsWith('life_')) {
    return runDailyLifeEngine(engineId, inputs, context, engineParams);
  }
  if (engineId.startsWith('con_')) {
    return runConstructionEngine(engineId, inputs, context, engineParams);
  }
  if (engineId.startsWith('shop_') || engineId.startsWith('trv_')) {
    return runShoppingTravelEngine(engineId, inputs, context, engineParams);
  }
  if (
    engineId.startsWith('tech_') ||
    engineId.startsWith('math_') ||
    engineId.startsWith('dt_') ||
    engineId.startsWith('agri_')
  ) {
    return runTechMathDtAgriEngine(engineId, inputs, context, engineParams);
  }

  throw new CalculationError(`No engine registered for "${engineId}" (${calculator.id}).`);
}
