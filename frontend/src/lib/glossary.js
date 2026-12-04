/** One-line, plain-English explanations shown as tooltips. Keys are lower case. */
export const GLOSSARY = {
  'full table scan': 'MySQL reads every row of the table because no index helps with this query.',
  filesort: 'MySQL sorts the rows itself, in memory or on disk, because no index returns them in order.',
  'temp table': 'MySQL builds a temporary table to group or sort the rows. Slow on large results.',
  cost: "MySQL's own score for how much work the query needs. Lower is better; compare it before and after a change.",
  rows: "MySQL's estimate of how many rows it must read, taken from table statistics. Not an exact count.",
  type: 'How MySQL reads the table. ALL means a full scan (slow), ref or range use an index, const is a single-row lookup (fast).',
  key: 'The index MySQL actually chose. NULL means it used none.',
  possible_keys: 'Indexes MySQL could have used. If this lists some but key is NULL, it judged them not worth it.',
  key_len: 'How many bytes of the chosen index are used. A short value can mean only part of a composite index helps.',
  'filtered %': 'The share of the rows read that survive the WHERE filter. A low value means a lot of wasted reading.',
  extra: 'Extra notes from MySQL, such as Using filesort, Using temporary or Using index.',
  select_type: 'The kind of SELECT: SIMPLE for a plain query, or SUBQUERY, DERIVED, UNION for nested parts.',
  ref: 'What the index is compared against: a constant or a column from an earlier table.',
};

export const explain = (term) => GLOSSARY[String(term).toLowerCase()] || null;
