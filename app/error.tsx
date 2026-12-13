"use client";
export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <div className="loader">
      <strong>Не удалось открыть обзор</strong>
      <button className="primary" onClick={reset}>
        Повторить
      </button>
    </div>
  );
}
