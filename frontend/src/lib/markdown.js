import { buildVerdict } from './verdict.js';

const cell = (v) => String(v ?? '-').replace(/\|/g, '\\|').replace(/\s+/g, ' ');

/** The analysis as Markdown, ready to paste into a pull request or a ticket. Pure function. */
export function buildMarkdown(result, sql) {
  const v = buildVerdict(result);
  const query = (result.query || sql || '').trim();
  const out = [`## Query analysis: ${v.headline}`, ''];

  if (query) out.push('```sql', query, '```', '');
  if (result.summary) out.push(result.summary, '');
  if (v.biggest) out.push(`**Biggest problem:** ${v.biggest.text}`, '');
  if (v.topFix?.kind === 'index') out.push('**Top fix:**', '', '```sql', v.topFix.ddl, '```', '');
  else if (v.topFix) out.push(`**Top fix:** ${v.topFix.text}`, '');

  const plan = result.executionPlan || [];
  if (plan.length) {
    out.push('**EXPLAIN**', '', '| table | type | key | rows | extra |', '| --- | --- | --- | --- | --- |');
    for (const r of plan) out.push(`| ${cell(r.table)} | ${cell(r.type)} | ${cell(r.key)} | ${cell(r.rows)} | ${cell(r.extra)} |`);
    out.push('');
  }

  const issues = result.performanceIssues || [];
  if (issues.length) {
    out.push('**Findings**', '');
    for (const i of issues) {
      const fix = i.suggestion ? ` Fix: ${i.suggestion}` : '';
      out.push(`- **${i.title}**${i.table ? ` (\`${i.table}\`)` : ''}: ${i.description || ''}${fix}`.trimEnd());
    }
    out.push('');
  }
  return out.join('\n').trimEnd() + '\n';
}
