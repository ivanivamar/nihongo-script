import { Modal } from './Modal';
import { Button } from './ui';
import { useStore } from '@/data/store';

/** "¿Eliminar esta clase?": says what goes (the class notebook, its cards) before deleting. */
export function DeleteClassDialog({ classId, onCancel, onDeleted }: { classId: string; onCancel: () => void; onDeleted: () => void }) {
  const cls = useStore((s) => s.classes.find((c) => c.id === classId));
  const cards = useStore((s) => {
    const ids = new Set(cls?.sections.map((x) => x.id));
    return s.entries.filter((e) => e.sectionId && ids.has(e.sectionId)).length;
  });
  if (!cls) return null;
  const lines = cls.sections.reduce((n, x) => n + x.lines.length, 0);
  return (
    <Modal label="Eliminar la clase" onClose={onCancel}>
      <div className="col" style={{ gap: 8 }}>
        <h2 style={{ fontSize: 20, fontWeight: 300 }}>¿Eliminar esta clase?</h2>
        <p className="muted" style={{ fontSize: 14, lineHeight: 1.55 }}>
          Se borran el cuaderno de la clase ({cls.sections.length} {cls.sections.length === 1 ? 'sección' : 'secciones'}, {lines} {lines === 1 ? 'línea' : 'líneas'}, con tu tinta)
          {cards === 1 ? ' y la tarjeta que creó, con su historial de repaso' : cards > 1 ? ` y las ${cards} tarjetas que creó, con su historial de repaso` : ''}. También en tus otros dispositivos.
        </p>
        <p style={{ fontSize: 13, color: 'var(--vermilion-dark)' }}>No se puede deshacer.</p>
      </div>
      <div className="row" style={{ gap: 10 }}>
        <Button label="Cancelar" className="grow" onClick={onCancel} />
        <Button
          label="Eliminar"
          variant="primary"
          className="grow danger-fill"
          onClick={() => {
            useStore.getState().deleteClass(classId);
            onDeleted();
          }}
        />
      </div>
    </Modal>
  );
}
