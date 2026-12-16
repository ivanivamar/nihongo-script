import { router } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';

import { SectionDialog } from '@/components/SectionDialog';
import { useStore } from '@/data/store';
import type { SectionKind } from '@/data/types';
import { weekday, shortDate } from '@/lib/format';

/** "Empezar la clase de hoy": choose the first section. Suggests what the last class started with. */
export default function StartClass() {
  const { lastFirst, nextNumber, startClass } = useStore(
    useShallow((s) => {
      const done = s.classes.filter((c) => c.endedAt);
      const last = done[done.length - 1];
      const latest = [...s.lessons].sort((a, b) => b.number - a.number)[0];
      const today = latest && new Date(latest.date).toDateString() === new Date().toDateString();
      return {
        lastFirst: last?.sections[0]?.kind as SectionKind | undefined,
        nextNumber: today ? latest.number : (latest?.number ?? 0) + 1,
        startClass: s.startClass,
      };
    }),
  );
  const now = new Date().toISOString();
  return (
    <SectionDialog
      title="Clase de hoy"
      subtitle={`Lección ${nextNumber} · ${weekday(now)} ${shortDate(now)} · ¿con qué empezáis?`}
      initial={lastFirst ?? 'kanji'}
      hint={lastFirst ? 'como la última vez' : undefined}
      confirmLabel="Empezar clase"
      onCancel={() => router.back()}
      onConfirm={(kind, title) => {
        startClass(kind, title);
        router.replace('/clase');
      }}
    />
  );
}
