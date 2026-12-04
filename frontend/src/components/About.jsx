import { AUTHOR_URL, REPO_URL } from '../config.js';

export default function About() {
  return (
    <footer className="about">
      <div>
        <h2>What it does</h2>
        <p>Runs EXPLAIN on your SQL and turns the plan into a verdict, a fix and a diagram.</p>
      </div>
      <div>
        <h2>Is it safe?</h2>
        <p>Your statement is never executed. Only EXPLAIN runs, and pasted tables live in a temporary copy that is deleted afterwards.</p>
      </div>
      <div>
        <h2>Slow first load?</h2>
        <p>The free server sleeps when idle. The first request can take up to a minute; after that it is fast.</p>
      </div>
      {(REPO_URL || AUTHOR_URL) && (
        <p className="about-links">
          {REPO_URL && <a href={REPO_URL} target="_blank" rel="noreferrer">Source on GitHub</a>}
          {AUTHOR_URL && <a href={AUTHOR_URL} target="_blank" rel="noreferrer">Built by me</a>}
        </p>
      )}
    </footer>
  );
}
