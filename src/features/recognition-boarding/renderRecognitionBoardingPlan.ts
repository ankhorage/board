import type { RecognitionBoardingPlan } from '../../types/recognitionBoarding.js';

/*** Renders a boarding plan as deterministic, newline-terminated JSON. */
export function renderRecognitionBoardingPlan(plan: RecognitionBoardingPlan): string {
  return `${JSON.stringify(plan, null, 2)}\n`;
}
