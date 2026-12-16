import { Redirect, router } from 'expo-router';

import { SectionDialog } from '@/components/SectionDialog';
import { activeClass, NEXT_SUGGESTION, useStore } from '@/data/store';

/** "Siguiente sección": same dialog, pre-selecting what usually comes next. */
export default function NextSection() {
  const cls = useStore(activeClass);
  const addSection = useStore((s) => s.addSection);
  const current = cls?.sections.find((s) => s.id === cls.currentSectionId);
  if (!cls || !current) return <Redirect href="/" />;
  const suggested = NEXT_SUGGESTION[current.kind] ?? 'notes';
  const n = current.lines.length;
  return (
    <SectionDialog
      title="Siguiente sección"
      subtitle={`Termina «${current.title}» (${n} ${n === 1 ? 'línea' : 'líneas'}) y empieza otra`}
      initial={suggested}
      hint="sugerida"
      confirmLabel="Empezar sección"
      onCancel={() => router.back()}
      onConfirm={(kind, title) => {
        addSection(kind, title);
        router.back();
      }}
      onFinish={() => router.replace('/clase/fin')}
    />
  );
}
