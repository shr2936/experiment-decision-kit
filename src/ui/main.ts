import { EXAMPLE_RUNS } from '../example/priceDrop';
import type { Experiment } from '../decision/types';
import { addMetricRow, fillForm, readForm } from './form';
import { mountPlanner } from './planner';
import { download, renderResults } from './results';
import './styles.css';

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;

const form = $<HTMLFormElement>('#experiment');
const rows = $<HTMLElement>('#metric-rows');
const results = $<HTMLElement>('#results');
const errors = $<HTMLElement>('#errors');

/** Runs an action, showing its problem instead of leaving stale results on screen. */
function attempt(action: () => void) {
  errors.textContent = '';
  try {
    action();
  } catch (error) {
    results.replaceChildren();
    errors.textContent = error instanceof Error ? error.message : String(error);
  }
}

function load(experiment: Experiment) {
  fillForm(form, rows, experiment);
  renderResults(results, experiment);
}

mountPlanner($('#planner'), $('#plan-output'));

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-example]')) {
  button.addEventListener('click', () =>
    attempt(() => load(EXAMPLE_RUNS[button.dataset.example as keyof typeof EXAMPLE_RUNS]())),
  );
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  attempt(() => renderResults(results, readForm(form, rows)));
});
// Results must never describe numbers that are no longer in the form.
form.addEventListener('input', () => results.replaceChildren());

$('#add-metric').addEventListener('click', () => addMetricRow(rows, rows.children.length ? 'secondary' : 'primary'));

$('#export').addEventListener('click', () =>
  attempt(() => download('experiment.json', JSON.stringify(readForm(form, rows), null, 2))),
);

$<HTMLInputElement>('#import').addEventListener('change', async (event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const text = await file.text();
  input.value = '';
  attempt(() => {
    try {
      load(JSON.parse(text) as Experiment);
    } catch (cause) {
      throw new Error(`Could not read that file as an experiment: ${(cause as Error).message}`);
    }
  });
});

addMetricRow(rows, 'primary');
