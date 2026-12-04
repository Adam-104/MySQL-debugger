import { useState } from 'react';
import Icon from './Icon.jsx';
import Term from './Term.jsx';
import { buildVerdict } from '../lib/verdict.js';
import { buildMarkdown } from '../lib/markdown.js';

const LABELS = {
  SELECT: 'SELECT query',
  CTE_SELECT: 'SELECT with CTE',
  INSERT: 'INSERT',
  REPLACE: 'REPLACE',
  UPDATE: 'UPDATE',
  DELETE: 'DELETE',
  CREATE_VIEW: 'CREATE VIEW',
  CREATE_TRIGGER: 'CREATE TRIGGER',
  CREATE_INDEX: 'CREATE INDEX',
};
const ICON = { bad: 'alert', meh: 'circle', info: 'info', good: 'check' };

/** The answer first: one verdict, the biggest problem and the top fix. Details live in the tabs below. */
export default function Verdict({ result, onOpenFixes }) {
  const [copied, setCopied] = useState(false);
  const [mdCopied, setMdCopied] = useState(false);
  const v = buildVerdict(result);
  const plan = result.jsonExecutionPlan;
  const rows = (result.executionPlan || []).reduce((sum, r) => sum + (r.rows || 0), 0);

  async function copyDdl() {
    try {
      await navigator.clipboard.writeText(v.topFix.ddl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable (e.g. http): the text stays visible and selectable */
    }
  }

  async function copyMarkdown() {
    try {
      await navigator.clipboard.writeText(buildMarkdown(result));
      setMdCopied(true);
      setTimeout(() => setMdCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <section className={`card verdict tone-${v.tone}`} aria-labelledby="verdict-title">
      <div className="verdict-head">
        <span className="verdict-icon" aria-hidden="true"><Icon name={ICON[v.tone]} size={22} /></span>
        <div className="verdict-text">
          <h2 id="verdict-title">{v.headline}</h2>
          <p className="verdict-summary">
            <span className="stmt">{LABELS[result.statementType] || result.statementType}</span> {result.summary}
          </p>
        </div>
      </div>

      {(v.biggest || v.topFix) && (
        <div className="verdict-body">
          {v.biggest && (
            <div className="verdict-block">
              <span className="verdict-label">Biggest problem</span>
              <p>{v.biggest.text}</p>
            </div>
          )}
          {v.topFix && (
            <div className="verdict-block fix">
              <span className="verdict-label">Top fix</span>
              {v.topFix.kind === 'index' ? (
                <div className="ddl">
                  <pre>{v.topFix.ddl}</pre>
                  <button className="ghost" type="button" onClick={copyDdl}>
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              ) : (
                <p>{v.topFix.text}</p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="verdict-foot">
        <p className="facts">
          <span>{result.executionFlow?.length ?? 0} steps</span>
          {result.executionPlan?.length > 0 && <span>~{rows.toLocaleString()} <Term>rows</Term></span>}
          {plan?.queryCost != null && <span><Term>cost</Term> {plan.queryCost.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>}
          {plan && <span className={plan.orderingUsingFilesort ? 'on' : ''}>{plan.orderingUsingFilesort ? <Term>filesort</Term> : 'no filesort'}</span>}
          {plan && <span className={plan.groupingUsingTemporaryTable ? 'on' : ''}>{plan.groupingUsingTemporaryTable ? <Term term="temp table">temp table</Term> : 'no temp table'}</span>}
        </p>
        <div className="verdict-actions">
          <button className="ghost" type="button" onClick={copyMarkdown} title="Copy the verdict, fix and plan as Markdown">
            <Icon name="copy" size={14} /> {mdCopied ? 'Copied' : 'Copy as Markdown'}
          </button>
        {(v.counts.warning + v.counts.notice + v.counts.info > 0 || v.indexCount > 0) && (
          <button className="ghost" type="button" onClick={onOpenFixes}>
            See all fixes <Icon name="arrow" size={14} />
          </button>
        )}
        </div>
      </div>
    </section>
  );
}
