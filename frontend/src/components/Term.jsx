import { explain } from '../lib/glossary.js';

/** A word with a dotted underline that explains itself on hover, keyboard focus or tap. */
export default function Term({ children, term }) {
  const tip = explain(term ?? children);
  if (!tip) return <>{children}</>;
  return (
    <span className="term" tabIndex={0} role="note" data-tip={tip} aria-label={`${children}: ${tip}`}>
      {children}
    </span>
  );
}
