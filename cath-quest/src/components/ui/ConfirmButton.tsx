import { useState } from 'react';

/** Asks in the page itself, because browser pop-ups are blocked in some embedded viewers. */
export function ConfirmButton({ label, question, yes, tone = 'btn-danger', testId, onConfirm }: { label: string; question: string; yes: string; tone?: string; testId?: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" data-testid={testId} className={`btn ${tone}`} onClick={() => setAsking(true)}>{label}</button>;
  return (
    <div role="alertdialog" aria-label={question} className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-ink/60 p-3">
      <p className="max-w-sm text-sm">{question}</p>
      <button type="button" autoFocus className="btn btn-ghost" onClick={() => setAsking(false)}>Cancel</button>
      <button type="button" data-testid={testId && `${testId}-yes`} className={`btn ${tone}`} onClick={() => { setAsking(false); onConfirm(); }}>{yes}</button>
    </div>
  );
}
