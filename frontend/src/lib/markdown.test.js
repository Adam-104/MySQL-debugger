import { describe, expect, it } from 'vitest';
import { buildMarkdown } from './markdown.js';

const RESULT = {
  query: 'SELECT 1',
  summary: 'Reads data with a SELECT.',
  executionPlan: [{ table: 'orders', type: 'ALL', key: null, rows: 100, extra: 'Using filesort' }],
  performanceIssues: [{ severity: 'WARNING', title: 'Full Table Scan', table: 'orders', estimatedRows: 100, description: 'Reads every row.', suggestion: 'Add an index.' }],
  indexSuggestions: [{ table: 'orders', columns: ['status'], ddl: 'CREATE INDEX i ON orders (status);', reason: 'why' }],
};

describe('buildMarkdown', () => {
  it('includes the query, the top fix, the EXPLAIN table and the findings', () => {
    const md = buildMarkdown(RESULT);
    expect(md).toContain('## Query analysis: 1 warning, 1 index suggested');
    expect(md).toContain('```sql\nSELECT 1\n```');
    expect(md).toContain('CREATE INDEX i ON orders (status);');
    expect(md).toContain('| orders | ALL | - | 100 | Using filesort |');
    expect(md).toContain('- **Full Table Scan** (`orders`): Reads every row. Fix: Add an index.');
  });

  it('copes with a result that has nothing wrong', () => {
    const md = buildMarkdown({ query: 'SELECT 1', summary: 'ok' });
    expect(md).toContain('No problems found');
    expect(md).not.toContain('**Findings**');
  });
});
