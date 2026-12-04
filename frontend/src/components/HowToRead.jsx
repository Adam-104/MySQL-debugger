import { useState } from 'react';
import Icon from './Icon.jsx';

const KEY = 'mysql-debugger:intro-dismissed';
const seen = () => {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

/** Shown once, above the first result. Dismissing it is remembered in this browser. */
export default function HowToRead() {
  const [hidden, setHidden] = useState(seen);
  if (hidden) return null;
  const close = () => {
    try { localStorage.setItem(KEY, '1'); } catch { /* private mode: just hide for now */ }
    setHidden(true);
  };
  return (
    <aside className="howto" aria-label="How to read the result">
      <ol>
        <li><b>Verdict</b> says whether the query is a problem and why.</li>
        <li><b>Top fix</b> is a statement you can copy and test on a copy of your data.</li>
        <li><b>Tabs</b> show the plan, each step and every finding. Dotted words explain themselves.</li>
      </ol>
      <button type="button" className="ghost" onClick={close}>
        <Icon name="x" size={14} /> Got it
      </button>
    </aside>
  );
}
