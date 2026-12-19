import { analyze, type Analysis } from '../decision/analyze';
import { fmtP } from '../decision/format';
import { decisionMemo } from '../decision/memo';
import type { Experiment } from '../decision/types';
import { forestPlot } from './forest';

export function download(filename: string, text: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

const banner = (a: Analysis) => `
  <div class="verdict ${a.call.toLowerCase()}">
    <p class="call" data-testid="call">${a.call}</p>
    <ul data-testid="reasons"></ul>
    <p><strong>Next step:</strong> ${a.nextStep}</p>
  </div>
  <p class="check ${a.srm.mismatch ? 'bad' : ''}" data-testid="srm">
    ${a.srm.mismatch ? '&#9888; Sample ratio mismatch' : '&#10003; No sample ratio mismatch'} (p ${a.srm.pValue < 0.0001 ? '&lt; 0.0001' : `= ${fmtP(a.srm.pValue)}`})
    ${a.early ? '<br />&#9888; Early look: the planned size or duration has not been reached.' : ''}
  </p>`;

export function renderResults(container: HTMLElement, experiment: Experiment) {
  const analysis = analyze(experiment);
  const memo = decisionMemo(experiment, analysis);
  container.innerHTML = `
    ${banner(analysis)}
    ${forestPlot(analysis)}
    <h3>Decision memo</h3>
    <div class="toolbar">
      <button type="button" id="copy-memo">Copy Markdown</button>
      <button type="button" id="save-memo">Download .md</button>
    </div>
    <pre data-testid="memo" tabindex="0"></pre>`;
  // User-typed metric names go in as text, never as HTML.
  container.querySelector('[data-testid="reasons"]')!.append(
    ...analysis.reasons.map((reason) => Object.assign(document.createElement('li'), { textContent: reason })),
  );
  container.querySelector('pre')!.textContent = memo;
  container.querySelector('#copy-memo')!.addEventListener('click', () => navigator.clipboard.writeText(memo));
  container.querySelector('#save-memo')!.addEventListener('click', () => download('decision-memo.md', memo));
}
