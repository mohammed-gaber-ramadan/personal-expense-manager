"use client";
export default function Error({ reset }: { reset: () => void }) {
  return (
    <main className="loading-screen">
      <h1>Your workspace couldn’t load.</h1>
      <p>Your saved records haven’t changed.</p>
      <button className="button primary" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
