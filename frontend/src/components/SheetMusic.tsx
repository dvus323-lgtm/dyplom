import abcjs from 'abcjs';
import { useEffect, useRef } from 'react';

interface Props {
  abcNotation: string;
}

export function SheetMusic({ abcNotation }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current || !abcNotation) return;

    abcjs.renderAbc(containerRef.current, abcNotation, {
      responsive: 'resize',
      staffwidth: containerRef.current.offsetWidth - 40,
      scale: 1.15,
      paddingtop: 10,
      paddingbottom: 10,
      paddingright: 20,
      paddingleft: 20,
      add_classes: true,
      foregroundColor: '#E8ECF4',
    });
  }, [abcNotation]);

  return (
    <section className="glass animate-fade-up rounded-2xl p-6 md:p-8">
      <h2 className="mb-4 text-lg font-semibold">Нотний запис</h2>

      <div
        ref={containerRef}
        className="abcjs-container overflow-x-auto rounded-xl border border-border bg-background/40 p-4"
      />

      <details className="mt-4 rounded-xl border border-border bg-background/40 p-3">
        <summary className="cursor-pointer text-sm font-medium text-text-secondary">
          Показати ABC-нотацію
        </summary>
        <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-text-secondary">
{abcNotation}
        </pre>
      </details>
    </section>
  );
}
