import { fmtCount } from '../decision/format';
import {
  duration,
  minimumDetectableEffect,
  sampleSizeNonInferiority,
  sampleSizeProportions,
} from '../stats/power';

export function mountPlanner(form: HTMLFormElement, output: HTMLElement) {
  const update = () => {
    const read = (name: string) => Number((form.elements.namedItem(name) as HTMLInputElement).value);
    const baseline = read('baseline') / 100;
    const mde = read('mde') / 100;
    const alpha = read('alpha');
    const power = read('power') / 100;
    const traffic = read('traffic');
    const share = read('share') / 100;
    const guardBase = read('guardBase') / 100;
    const margin = read('guardMargin') / 100;

    const valid =
      [baseline, baseline + mde, guardBase].every((p) => p > 0 && p < 1) &&
      mde !== 0 && alpha > 0 && alpha < 0.5 && power > 0.5 && power < 1 &&
      traffic > 0 && share > 0 && share <= 1 && margin > 0;
    if (!valid) {
      output.textContent = 'Check the inputs: rates must be between 0 and 100%, power above 50%, effects non-zero.';
      return;
    }

    const primary = sampleSizeProportions(baseline, mde, alpha, power);
    const guardrail = sampleSizeNonInferiority(Math.sqrt(guardBase * (1 - guardBase)), margin, alpha, power);
    const perArm = Math.max(primary, guardrail);
    const days = duration(perArm, traffic, share, read('window'));
    const reachable = (traffic * share * days.enrolmentDays) / 2;
    const detectable = minimumDetectableEffect(baseline, reachable, alpha, power);

    output.innerHTML = `
      <dl class="stats">
        <div><dt>Users per arm</dt><dd data-testid="per-arm">${fmtCount(perArm)}</dd></div>
        <div><dt>Enrol for</dt><dd>${days.enrolmentDays} days</dd></div>
        <div><dt>Read out on day</dt><dd>${days.readoutDay}</dd></div>
        <div><dt>Detectable effect over those days</dt><dd>${(100 * detectable).toFixed(2)} pp</dd></div>
      </dl>
      <p class="note">Primary metric needs ${fmtCount(primary)} per arm, the guardrail needs ${fmtCount(guardrail)}; the larger one sets the plan.
      Fix these numbers before launch and analyze only once, on day ${days.readoutDay}.</p>`;
  };
  form.addEventListener('input', update);
  form.addEventListener('submit', (event) => event.preventDefault());
  update();
}
