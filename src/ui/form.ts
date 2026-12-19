// Two-way mapping between the readout form and an Experiment. The form shows proportion effects in
// percentage points and the treatment share in percent; the model always uses fractions.
import type { Experiment, GuardrailMetric, Metric, PrimaryMetric } from '../decision/types';

type Role = 'primary' | 'guardrail' | 'secondary';

/** Removes floating point noise such as 0.3000000000000001 before showing a number. */
const tidy = (n: number) => String(Number(n.toPrecision(10)));
/** Means and SDs: six digits are plenty for an input and fit in the box. */
const short = (n: number) => String(Number(n.toPrecision(6)));

const option = (value: string, label: string, selected: string) =>
  `<option value="${value}"${value === selected ? ' selected' : ''}>${label}</option>`;

export function addMetricRow(body: HTMLElement, role: Role, metric?: Metric, threshold?: number) {
  const row = document.createElement('tr');
  const kind = metric?.kind ?? 'proportion';
  const select = (field: string, label: string, options: [string, string][], selected: string) =>
    `<select data-field="${field}" aria-label="${label}">${options.map(([v, l]) => option(v, l, selected)).join('')}</select>`;
  const input = (field: string, label: string) =>
    `<input data-field="${field}" aria-label="${label}" type="number" step="any" />`;

  row.innerHTML = `
    <td>${select('role', 'Role', [['primary', 'Primary'], ['guardrail', 'Guardrail'], ['secondary', 'Secondary']], role)}</td>
    <td><input data-field="name" aria-label="Metric name" class="name" /></td>
    <td>${select('kind', 'Type', [['proportion', 'Proportion'], ['mean', 'Continuous']], kind)}</td>
    <td>${select('direction', 'Good direction', [['up', 'Higher'], ['down', 'Lower']], metric?.higherIsBetter === false ? 'down' : 'up')}</td>
    <td>${input('threshold', 'Minimum effect or margin')}</td>
    <td>${input('control', 'Control count or mean')}</td>
    <td>${input('controlSd', 'Control SD')}</td>
    <td>${input('treatment', 'Treatment count or mean')}</td>
    <td>${input('treatmentSd', 'Treatment SD')}</td>
    <td><button type="button" class="remove" aria-label="Remove metric">&times;</button></td>`;

  const set = (field: string, value: string) => {
    row.querySelector<HTMLInputElement>(`[data-field="${field}"]`)!.value = value;
  };
  if (metric) {
    set('name', metric.name);
    const values = metric.kind === 'proportion' ? metric.successes : metric.mean;
    const show = metric.kind === 'proportion' ? tidy : short;
    set('control', show(values.control));
    set('treatment', show(values.treatment));
    if (metric.kind === 'mean') {
      set('controlSd', short(metric.sd.control));
      set('treatmentSd', short(metric.sd.treatment));
    }
    if (threshold !== undefined) set('threshold', tidy(kind === 'proportion' ? 100 * threshold : threshold));
  }

  const sync = () => {
    const get = (field: string) => row.querySelector<HTMLSelectElement>(`[data-field="${field}"]`)!.value;
    const isMean = get('kind') === 'mean';
    for (const field of ['controlSd', 'treatmentSd']) {
      row.querySelector<HTMLInputElement>(`[data-field="${field}"]`)!.disabled = !isMean;
    }
    row.querySelector<HTMLInputElement>('[data-field="threshold"]')!.disabled = get('role') === 'secondary';
  };
  row.addEventListener('change', sync);
  row.querySelector('.remove')!.addEventListener('click', () => row.remove());
  body.append(row);
  sync();
}

const named = (form: HTMLFormElement, name: string) => form.elements.namedItem(name) as HTMLInputElement;

export function fillForm(form: HTMLFormElement, body: HTMLElement, e: Experiment) {
  const fields: Record<string, string> = {
    name: e.name,
    alpha: tidy(e.alpha),
    plannedPerArm: tidy(e.plannedPerArm),
    plannedDays: tidy(e.plannedDays),
    observedDays: tidy(e.observedDays),
    treatmentShare: tidy(100 * e.treatmentShare),
    usersControl: tidy(e.users.control),
    usersTreatment: tidy(e.users.treatment),
  };
  for (const [name, value] of Object.entries(fields)) named(form, name).value = value;
  body.replaceChildren();
  addMetricRow(body, 'primary', e.primary, e.primary.mde);
  for (const g of e.guardrails) addMetricRow(body, 'guardrail', g, g.margin);
  for (const s of e.secondary) addMetricRow(body, 'secondary', s);
}

/** Reads the form. Blank numbers become NaN so that validation rejects them instead of using 0. */
export function readForm(form: HTMLFormElement, body: HTMLElement): Experiment {
  const number = (text: string) => (text.trim() === '' ? NaN : Number(text));
  const top = (name: string) => number(named(form, name).value);
  const primaries: PrimaryMetric[] = [];
  const guardrails: GuardrailMetric[] = [];
  const secondary: Metric[] = [];

  for (const row of body.querySelectorAll('tr')) {
    const text = (field: string) => row.querySelector<HTMLInputElement>(`[data-field="${field}"]`)!.value;
    const value = (field: string) => number(text(field));
    const base = { name: text('name') || 'Unnamed metric', higherIsBetter: text('direction') === 'up' };
    const pair = { control: value('control'), treatment: value('treatment') };
    const metric: Metric =
      text('kind') === 'mean'
        ? { ...base, kind: 'mean', mean: pair, sd: { control: value('controlSd'), treatment: value('treatmentSd') } }
        : { ...base, kind: 'proportion', successes: pair };
    const threshold = metric.kind === 'proportion' ? value('threshold') / 100 : value('threshold');
    if (text('role') === 'primary') primaries.push({ ...metric, mde: threshold });
    else if (text('role') === 'guardrail') guardrails.push({ ...metric, margin: threshold });
    else secondary.push(metric);
  }
  if (primaries.length !== 1) {
    throw new Error('Choose exactly one primary metric. Several "primary" metrics invite cherry-picking.');
  }

  return {
    name: named(form, 'name').value || 'Untitled experiment',
    alpha: top('alpha'),
    plannedPerArm: top('plannedPerArm'),
    plannedDays: top('plannedDays'),
    observedDays: top('observedDays'),
    treatmentShare: top('treatmentShare') / 100,
    users: { control: top('usersControl'), treatment: top('usersTreatment') },
    primary: primaries[0],
    guardrails,
    secondary,
  };
}
