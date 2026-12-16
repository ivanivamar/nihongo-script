import { EmptyState } from '@/components/ui';
import { href } from '@/router';

/** Unknown address (an old link, a typo). */
export function Placeholder({ name }: { name: string }) {
  return (
    <EmptyState glyph="迷" title="Página no encontrada" body={`No hay nada en ${name}.`}>
      <a className="btn secondary" href={href('/')}>
        Volver al inicio
      </a>
    </EmptyState>
  );
}
