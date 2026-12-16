import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { ConjugationTable, EntryEditor, EntryHero, Examples, KanjiLinks, Notes } from './EntryDetail';
import { Furigana } from './Furigana';
import { ConflictCard } from './Sync';
import { Button, Chip, Eyebrow, Serif, StatusText, T, TYPE_LABEL } from './ui';
import { WebShell } from './WebShell';
import { findWord, plain } from '@/data/dictionary';
import { dueEntryIds, latestLesson, useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { longDate, shortDate } from '@/lib/format';
import { searchEntries } from '@/lib/search';
import { colors } from '@/theme';

type Scope = { kind: 'lesson'; id: string } | { kind: 'week' } | { kind: 'unsure' } | { kind: 'due' } | { kind: 'jlpt'; level: string };

/** Web home: notebooks and collections, entry list, and one entry's full detail at the same time. */
export function Workspace() {
  const { notebooks, lessons, entries, latest, dueCsv } = useStore(
    useShallow((s) => ({ notebooks: s.notebooks, lessons: s.lessons, entries: s.entries, latest: latestLesson(s), dueCsv: dueEntryIds(s).join(',') })),
  );
  // Phone routes that open here on desktop pass what to show: ?lesson=, ?q=, ?unsure=1.
  const params = useLocalSearchParams<{ lesson?: string; q?: string; unsure?: string }>();
  const [scope, setScope] = useState<Scope>(params.lesson ? { kind: 'lesson', id: params.lesson } : latest ? { kind: 'lesson', id: latest.id } : { kind: 'week' });
  const [onlyUnsure, setOnlyUnsure] = useState(params.unsure === '1');
  const [q, setQ] = useState(params.q ?? '');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    if (params.lesson) setScope({ kind: 'lesson', id: params.lesson });
    if (params.unsure) setOnlyUnsure(params.unsure === '1');
    if (params.q !== undefined) setQ(params.q);
  }, [params.lesson, params.q, params.unsure]);
  const due = useMemo(() => new Set(dueCsv ? dueCsv.split(',') : []), [dueCsv]);
  // The latest class written for the selected lesson, for the web class review.
  const lessonClass = useStore((s) => (scope.kind === 'lesson' ? s.classes.filter((c) => c.lessonId === scope.id).at(-1) : undefined));

  const list = useMemo(() => {
    const weekAgo = Date.now() - 7 * 864e5;
    let l = entries.filter((e) => {
      switch (scope.kind) {
        case 'lesson':
          return e.lessonId === scope.id;
        case 'week':
          return +new Date(e.createdAt) >= weekAgo;
        case 'unsure':
          return e.unsure;
        case 'due':
          return due.has(e.id);
        case 'jlpt':
          return findWord(plain(e.text))?.jlpt === scope.level;
      }
    });
    if (onlyUnsure) l = l.filter((e) => e.unsure);
    if (q) l = searchEntries(entries, q);
    return l.sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  }, [entries, scope, onlyUnsure, q, due]);

  const selected = list.find((e) => e.id === selectedId) ?? list[0];

  // j / k move through the list, Enter opens full page.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const i = list.findIndex((x) => x.id === selected?.id);
      if (e.key === 'j' || e.key === 'ArrowDown') setSelectedId(list[Math.min(list.length - 1, i + 1)]?.id ?? null);
      if (e.key === 'k' || e.key === 'ArrowUp') setSelectedId(list[Math.max(0, i - 1)]?.id ?? null);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [list, selected]);

  const nb = notebooks[0];
  const sortedLessons = [...lessons].filter((l) => l.notebookId === nb?.id).sort((a, b) => b.number - a.number);
  const title =
    scope.kind === 'lesson'
      ? (() => {
          const l = lessons.find((x) => x.id === scope.id);
          return l ? `Lección ${l.number} · ${longDate(l.date)}` : 'Lección';
        })()
      : scope.kind === 'week'
        ? 'Esta semana'
        : scope.kind === 'unsure'
          ? 'Dudas'
          : scope.kind === 'due'
            ? 'Para repasar'
            : scope.level;

  return (
    <WebShell search={q} onSearch={setQ}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <ScrollView style={{ flexGrow: 0, flexBasis: 240, borderRightWidth: 1, borderColor: colors.line }} contentContainerStyle={{ paddingVertical: 24, paddingHorizontal: 16, gap: 24 }}>
          <View style={{ gap: 2 }}>
            <Eyebrow style={{ paddingHorizontal: 10, paddingBottom: 6 }}>CUADERNOS</Eyebrow>
            <T weight={400} style={{ paddingVertical: 8, paddingHorizontal: 10, fontSize: 14 }}>
              {nb?.name}
            </T>
            {sortedLessons.map((l) => {
              const on = scope.kind === 'lesson' && scope.id === l.id;
              return (
                <NavItem key={l.id} on={on} indent label={`Lección ${l.number} · ${shortDate(l.date)}`} count={entries.filter((e) => e.lessonId === l.id).length} onPress={() => setScope({ kind: 'lesson', id: l.id })} />
              );
            })}
          </View>
          <View style={{ gap: 2 }}>
            <Eyebrow style={{ paddingHorizontal: 10, paddingBottom: 6 }}>COLECCIONES</Eyebrow>
            <NavItem label="Esta semana" on={scope.kind === 'week'} count={entries.filter((e) => +new Date(e.createdAt) >= Date.now() - 7 * 864e5).length} onPress={() => setScope({ kind: 'week' })} />
            <NavItem label="Dudas" alert on={scope.kind === 'unsure'} count={entries.filter((e) => e.unsure).length} onPress={() => setScope({ kind: 'unsure' })} />
            <NavItem label="Para repasar" on={scope.kind === 'due'} count={due.size} onPress={() => setScope({ kind: 'due' })} />
            {['N3', 'N4', 'N5'].map((lv) => (
              <NavItem key={lv} label={lv} on={scope.kind === 'jlpt' && scope.level === lv} onPress={() => setScope({ kind: 'jlpt', level: lv })} />
            ))}
          </View>
        </ScrollView>

        <ScrollView style={{ flex: 1, minWidth: 420, borderRightWidth: 1, borderColor: colors.line }} contentContainerStyle={{ paddingVertical: 24, paddingHorizontal: 28 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <View>
              <T style={{ fontSize: 12, color: colors.text3 }}>{q ? `Búsqueda «${q}»` : nb?.name}</T>
              <T weight={200} accessibilityRole="header" style={{ fontSize: 28, marginTop: 2 }}>
                {q ? `${list.length} resultados` : title}
              </T>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Chip label="Todas" selected={!onlyUnsure} onPress={() => setOnlyUnsure(false)} />
              <Chip label="Dudosas" selected={onlyUnsure} onPress={() => setOnlyUnsure(true)} />
              {lessonClass && <Button label="Repaso de la clase" height={34} textStyle={{ fontSize: 12 }} onPress={() => router.push({ pathname: '/repaso-clase/[id]', params: { id: lessonClass.id } })} />}
              {scope.kind === 'lesson' && <Button label="Hoja de estudio" icon="print" height={34} textStyle={{ fontSize: 12 }} onPress={() => router.push(`/hoja/${scope.id}`)} />}
              {scope.kind === 'lesson' && <Button label="Práctica de kanji" height={34} textStyle={{ fontSize: 12 }} onPress={() => router.push('/hoja-practica')} />}
            </View>
          </View>
          <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.line }}>
            {[
              ['TIPO', 16],
              ['TEXTO', 30],
              ['SIGNIFICADO', 38],
              ['ESTADO', 16],
            ].map(([h, w]) => (
              <Eyebrow key={h} style={{ width: `${w}%`, paddingVertical: 8, paddingHorizontal: 8 }}>
                {h}
              </Eyebrow>
            ))}
          </View>
          {list.length === 0 && <T style={{ padding: 16, fontSize: 13, color: colors.text3 }}>Nada aquí todavía.</T>}
          {list.map((e) => (
            <Row key={e.id} entry={e} on={selected?.id === e.id} onPress={() => setSelectedId(e.id)} />
          ))}
          <T style={{ marginTop: 16, fontSize: 12, color: colors.text3 }}>J / K para moverte por la lista.</T>
        </ScrollView>

        <View style={{ flexBasis: 460, flexGrow: 0, flexShrink: 1 }}>{selected ? <DetailPane key={selected.id} entry={selected} /> : null}</View>
      </View>
    </WebShell>
  );
}

function NavItem({ label, count, on, indent, alert, onPress }: { label: string; count?: number; on?: boolean; indent?: boolean; alert?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{ paddingVertical: 7, paddingRight: 10, paddingLeft: indent ? 22 : 10, borderRadius: 8, flexDirection: 'row', justifyContent: 'space-between', backgroundColor: on ? colors.card : 'transparent', borderWidth: 1, borderColor: on ? colors.line : 'transparent' }}
    >
      <T style={{ fontSize: 13, color: on ? colors.ink : colors.text2 }}>{label}</T>
      {count !== undefined ? <T style={{ fontSize: 13, color: alert && count ? colors.vermilionDark : colors.text3 }}>{count}</T> : null}
    </Pressable>
  );
}

function Row({ entry, on, onPress }: { entry: Entry; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      onLongPress={() => router.push(`/entrada/${entry.id}`)}
      style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: colors.lineSoft, backgroundColor: on ? colors.card : 'transparent', borderLeftWidth: 2, borderLeftColor: on ? colors.ink : 'transparent' }}
    >
      <T style={{ width: '16%', paddingVertical: 12, paddingHorizontal: 8, fontSize: 12, color: colors.text2 }}>{TYPE_LABEL[entry.type]}</T>
      <View style={{ width: '30%', paddingVertical: 8, paddingHorizontal: 8 }}>
        {entry.type === 'kanji' ? <Serif style={{ fontSize: 22 }}>{entry.text}</Serif> : <Furigana text={entry.text} size={entry.type === 'sentence' ? 15 : 20} />}
      </View>
      <T style={{ width: '38%', paddingVertical: 12, paddingHorizontal: 8, color: colors.text2 }} numberOfLines={2}>
        {entry.meanings.join(', ')}
      </T>
      <View style={{ width: '16%', paddingHorizontal: 8 }}>
        <StatusText status={entry.status} unsure={entry.unsure} />
      </View>
    </Pressable>
  );
}

function DetailPane({ entry }: { entry: Entry }) {
  const [editing, setEditing] = useState(false);
  return (
    <ScrollView contentContainerStyle={{ paddingVertical: 28, paddingHorizontal: 32, gap: 24 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Eyebrow>{TYPE_LABEL[entry.type].toUpperCase()}</Eyebrow>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <Button label={editing ? 'Cerrar' : 'Editar'} variant="ghost" height={36} textStyle={{ fontSize: 13 }} onPress={() => setEditing((v) => !v)} />
          <Button label="Abrir" variant="ghost" height={36} textStyle={{ fontSize: 13 }} onPress={() => router.push(`/entrada/${entry.id}`)} />
        </View>
      </View>
      <ConflictCard entry={entry} />
      {editing ? <EntryEditor entry={entry} onDone={() => setEditing(false)} /> : <EntryHero entry={entry} compact />}
      <KanjiLinks entry={entry} />
      {entry.verbClass ? (
        <View style={{ gap: 8 }}>
          <Eyebrow>CONJUGACIÓN</Eyebrow>
          <ConjugationTable entry={entry} />
        </View>
      ) : null}
      <View style={{ gap: 10 }}>
        <Eyebrow>EJEMPLOS</Eyebrow>
        <Examples entry={entry} />
      </View>
      <View style={{ gap: 6 }}>
        <Eyebrow>NOTAS</Eyebrow>
        <Notes entry={entry} />
      </View>
    </ScrollView>
  );
}
