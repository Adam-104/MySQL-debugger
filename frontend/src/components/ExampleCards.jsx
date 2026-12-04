/** One-click examples as a quiet line of links under the editor: a new visitor sees the tool working at once. */
export default function ExampleCards({ samples, onPick, disabled }) {
  const cards = samples.filter((s) => s.card);
  return (
    <section className="examples" aria-labelledby="examples-title">
      <h2 id="examples-title">Examples</h2>
      <ul className="example-list">
        {cards.map((s) => (
          <li key={s.card.title}>
            <button
              type="button"
              className="example-link"
              title={s.card.blurb}
              onClick={() => onPick(s)}
              disabled={disabled}
            >
              {s.card.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
