import Icon from './Icon.jsx';

/** The purpose of the app in one glance, shown only before the first analysis. */
export default function Hero({ onTry, disabled }) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <h2 id="hero-title">Find out why your MySQL query is slow, and how to fix it.</h2>
      <p className="hero-sub">
        Paste a query and get a plain-English verdict, the index that would fix it, and a picture of how MySQL reads
        your tables. Your query is never run, so it is safe to try on anything.
      </p>
      <ul className="hero-points">
        <li><Icon name="check" size={15} /> The slowest part, named</li>
        <li><Icon name="check" size={15} /> A CREATE INDEX you can copy</li>
        <li><Icon name="check" size={15} /> See the effect before you change anything</li>
      </ul>
      <div className="hero-cta">
        <button type="button" className="primary" onClick={onTry} disabled={disabled}>
          See it on a slow query <Icon name="arrow" size={15} />
        </button>
        <span>or paste your own below. For developers, students and anyone learning to read EXPLAIN.</span>
      </div>
    </section>
  );
}
