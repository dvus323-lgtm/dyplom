import { CheckCircle2 } from 'lucide-react';
import type { GenerationStatus } from '../types';

const STEPS: Array<{ id: GenerationStatus; label: string }> = [
  { id: 'analyzing', label: 'Аналізуємо емоцію' },
  { id: 'composing', label: 'Складаємо мелодію' },
  { id: 'synthesizing', label: 'Синтезуємо звук' },
];

const ORDER: GenerationStatus[] = ['analyzing', 'composing', 'synthesizing'];

interface Props {
  status: GenerationStatus;
}

export function ProgressSteps({ status }: Props) {
  if (status === 'idle' || status === 'error') return null;

  const activeIndex = ORDER.indexOf(status);
  const allDone = status === 'done';

  return (
    <ol className="mt-4 space-y-3">
      {STEPS.map((step, idx) => {
        const reached = allDone || idx <= activeIndex;
        const completed = allDone || idx < activeIndex;
        const current = !allDone && idx === activeIndex;

        return (
          <li
            key={step.id}
            className={`flex items-center gap-3 text-sm transition-colors ${
              reached ? 'text-text' : 'text-text-secondary/60'
            }`}
          >
            <span className="relative inline-flex h-3 w-3 shrink-0 items-center justify-center">
              {completed ? (
                <CheckCircle2 size={14} className="text-success" />
              ) : (
                <>
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      current ? 'bg-accent' : 'bg-border'
                    }`}
                  />
                  {current && (
                    <span className="absolute h-2.5 w-2.5 rounded-full bg-accent animate-pulse-ring" />
                  )}
                </>
              )}
            </span>
            <span>{step.label}{current ? '…' : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}
