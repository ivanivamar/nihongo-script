import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { GestureResponderEvent, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Icon } from '@/components/Icon';
import { Button, Chip, Header, Kbd, Screen, StatusText, T, TYPE_LABEL, useWide } from '@/components/ui';
import { WebShell } from '@/components/WebShell';
import { plain } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { Entry, EntryStatus, EntryType } from '@/data/types';
import { toMarkup } from '@/lib/furigana';
import { colors, sans } from '@/theme';

type Menu = null | 'type' | 'lesson' | 'tag' | 'status' | 'move' | 'tagging';
const COLS = [
  { key: 'sel', label: '', w: 44 },
  { key: 'type', label: 'TIPO', w: 100 },
  { key: 'text', label: 'TEXTO', w: 170 },
  { key: 'reading', label: 'LECTURA', w: 170 },
  { key: 'meaning', label: 'SIGNIFICADO', w: 260 },
  { key: 'lesson', label: 'LECCIÓN', w: 80 },
  { key: 'tags', label: 'ETIQUETAS', w: 160 },
  { key: 'status', label: 'ESTADO', w: 120 },
] as const;

/** Table view: spreadsheet-like list for bulk edits (tag, move, merge, delete, inline readings). */
export default function TableView() {
  const wide = useWide();
  const { entries, lessons, notebook } = useStore(useShallow((s) => ({ entries: s.entries, lessons: s.lessons, notebook: s.notebooks[0] })));
  const act = useStore(useShallow((s) => ({ updateEntry: s.updateEntry, tagEntries: s.tagEntries, untagEntry: s.untagEntry, moveEntries: s.moveEntries, deleteEntries: s.deleteEntries, mergeMany: s.mergeMany })));
  const [type, setType] = useState<EntryType | null>(null);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [status, setStatus] = useState<EntryStatus | 'unsure' | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [menu, setMenu] = useState<Menu>(null);
  const [editing, setEditing] = useState<{ id: string; field: 'reading' | 'meaning' | 'text'; value: string } | null>(null);
  const [newTag, setNewTag] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const lessonNo = (id: string) => lessons.find((l) => l.id === id)?.number;
  const sortedLessons = useMemo(() => [...lessons].sort((a, b) => b.number - a.number), [lessons]);
  const allTags = useMemo(() => Array.from(new Set(entries.flatMap((e) => e.tags ?? []))).sort(), [entries]);
  const rows = useMemo(
    () =>
      entries
        .filter((e) => (!type || e.type === type) && (!lessonId || e.lessonId === lessonId) && (!tag || e.tags?.includes(tag)) && (!status || (status === 'unsure' ? e.unsure : e.status === status && !e.unsure)))
        .sort((a, b) => (lessonNo(b.lessonId) ?? 0) - (lessonNo(a.lessonId) ?? 0) || a.createdAt.localeCompare(b.createdAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, type, lessonId, tag, status, lessons],
  );

  const toggle = (e: Entry, index: number, ev?: GestureResponderEvent) => {
    const shift = (ev?.nativeEvent as unknown as { shiftKey?: boolean })?.shiftKey;
    if (shift && anchor !== null) {
      const [a, b] = [Math.min(anchor, index), Math.max(anchor, index)];
      setSelected((s) => Array.from(new Set([...s, ...rows.slice(a, b + 1).map((r) => r.id)])));
    } else {
      setSelected((s) => (s.includes(e.id) ? s.filter((x) => x !== e.id) : [...s, e.id]));
      setAnchor(index);
    }
  };

  const save = () => {
    if (!editing) return;
    const e = entries.find((x) => x.id === editing.id);
    if (e) {
      if (editing.field === 'reading') {
        const reading = editing.value.trim();
        act.updateEntry(e.id, { reading, text: e.type === 'word' || e.type === 'expression' ? toMarkup(plain(e.text), reading) : e.text });
      } else if (editing.field === 'meaning') act.updateEntry(e.id, { meanings: editing.value.split(',').map((m) => m.trim()).filter(Boolean), meaningsLang: undefined });
      else act.updateEntry(e.id, { text: editing.value.trim() });
    }
    setEditing(null);
  };

  const filters = (
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', zIndex: 5 }}>
      <Chip label="Todas" selected={!type && !lessonId && !tag && !status} onPress={() => { setType(null); setLessonId(null); setTag(null); setStatus(null); }} />
      <FilterChip label={type ? TYPE_LABEL[type] : 'Tipo'} active={!!type} open={menu === 'type'} onPress={() => setMenu(menu === 'type' ? null : 'type')}
        options={(Object.keys(TYPE_LABEL) as EntryType[]).map((t) => ({ label: TYPE_LABEL[t], on: () => setType(t) }))} onClear={() => setType(null)} close={() => setMenu(null)} />
      <FilterChip label={lessonId ? `Lección ${lessonNo(lessonId)}` : 'Lección'} active={!!lessonId} open={menu === 'lesson'} onPress={() => setMenu(menu === 'lesson' ? null : 'lesson')}
        options={sortedLessons.map((l) => ({ label: `Lección ${l.number}`, on: () => setLessonId(l.id) }))} onClear={() => setLessonId(null)} close={() => setMenu(null)} />
      <FilterChip label={tag ?? 'Etiqueta'} active={!!tag} open={menu === 'tag'} onPress={() => setMenu(menu === 'tag' ? null : 'tag')}
        options={allTags.length ? allTags.map((t) => ({ label: t, on: () => setTag(t) })) : [{ label: 'Aún no hay etiquetas', on: () => {} }]} onClear={() => setTag(null)} close={() => setMenu(null)} />
      <FilterChip label={status ? (status === 'unsure' ? 'dudosa' : { new: 'nueva', learning: 'aprendiendo', known: 'sabida' }[status]) : 'Estado'} active={!!status} open={menu === 'status'} onPress={() => setMenu(menu === 'status' ? null : 'status')}
        options={[['new', 'nueva'], ['learning', 'aprendiendo'], ['known', 'sabida'], ['unsure', 'dudosa']].map(([k, l]) => ({ label: l, on: () => setStatus(k as EntryStatus) }))} onClear={() => setStatus(null)} close={() => setMenu(null)} />
    </View>
  );

  const toolbar = selected.length > 0 && (
    <View accessibilityRole="toolbar" accessibilityLabel="Acciones en bloque" style={{ marginTop: 14, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.ink, flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', zIndex: 4 }}>
      <T style={{ fontSize: 13, color: colors.paper, marginRight: 'auto' }}>
        {selected.length} {selected.length === 1 ? 'seleccionada' : 'seleccionadas'}
      </T>
      {menu === 'tagging' ? (
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <TextInput
            autoFocus
            accessibilityLabel="Nueva etiqueta"
            placeholder="etiqueta"
            placeholderTextColor={colors.onInkMuted}
            value={newTag}
            onChangeText={setNewTag}
            onSubmitEditing={() => {
              act.tagEntries(selected, newTag);
              setNewTag('');
              setMenu(null);
            }}
            style={[sans(300), { height: 34, minWidth: 140, borderRadius: 17, paddingHorizontal: 12, backgroundColor: colors.paper, color: colors.ink, fontSize: 13, outlineStyle: 'none' } as object]}
          />
          {allTags.slice(0, 4).map((t) => (
            <ToolbarButton key={t} label={t} onPress={() => { act.tagEntries(selected, t); setMenu(null); }} />
          ))}
        </View>
      ) : (
        <ToolbarButton label="Etiquetar" onPress={() => setMenu('tagging')} />
      )}
      <View>
        <ToolbarButton label="Mover a lección" onPress={() => setMenu(menu === 'move' ? null : 'move')} />
        {menu === 'move' && (
          <Dropdown
            options={sortedLessons.map((l) => ({ label: `Lección ${l.number}`, on: () => act.moveEntries(selected, l.id) }))}
            close={() => setMenu(null)}
          />
        )}
      </View>
      <ToolbarButton label="Fusionar" disabled={selected.length < 2} onPress={() => { act.mergeMany(selected); setSelected(selected.slice(0, 1)); }} />
      {confirmDelete ? (
        <>
          <ToolbarButton label={`Eliminar ${selected.length}: no se puede deshacer`} danger onPress={() => { act.deleteEntries(selected); setSelected([]); setConfirmDelete(false); }} />
          <ToolbarButton label="Cancelar" onPress={() => setConfirmDelete(false)} />
        </>
      ) : (
        <ToolbarButton label="Eliminar" danger onPress={() => setConfirmDelete(true)} />
      )}
    </View>
  );

  const cell = (e: Entry, field: 'reading' | 'meaning' | 'text', value: string, width: number, big?: boolean) =>
    editing?.id === e.id && editing.field === field ? (
      <View style={{ width, paddingHorizontal: 6, justifyContent: 'center' }}>
        <TextInput
          autoFocus
          accessibilityLabel={`${field === 'reading' ? 'Lectura' : field === 'meaning' ? 'Significado' : 'Texto'} de ${plain(e.text)}`}
          value={editing.value}
          onChangeText={(v) => setEditing({ ...editing, value: v })}
          onSubmitEditing={save}
          onBlur={save}
          onKeyPress={(k) => k.nativeEvent.key === 'Escape' && setEditing(null)}
          style={[sans(300), { height: 34, borderRadius: 8, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, paddingHorizontal: 8, fontSize: big ? 17 : 14, color: colors.ink, outlineStyle: 'none' } as object]}
        />
      </View>
    ) : (
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Editar celda"
        onPress={() => setEditing({ id: e.id, field, value })}
        style={{ width, paddingVertical: 12, paddingHorizontal: 8, justifyContent: 'center' }}
      >
        <T style={{ fontSize: big ? 18 : 14, color: field === 'text' ? colors.ink : colors.text2 }} numberOfLines={2}>
          {value || '—'}
        </T>
      </Pressable>
    );

  const table = (
    <ScrollView horizontal style={{ marginTop: 14 }} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={{ flex: 1, minWidth: COLS.reduce((a, c) => a + c.w, 0) }}>
        <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.line }}>
          {COLS.map((c) =>
            c.key === 'sel' ? (
              <Pressable key={c.key} accessibilityRole="checkbox" accessibilityLabel="Seleccionar todas" accessibilityState={{ checked: selected.length === rows.length && rows.length > 0 }} onPress={() => setSelected(selected.length === rows.length ? [] : rows.map((r) => r.id))} style={{ width: c.w, alignItems: 'center', justifyContent: 'center' }}>
                <Box on={selected.length === rows.length && rows.length > 0} />
              </Pressable>
            ) : (
              <T key={c.key} style={{ width: c.w, flexGrow: c.key === 'meaning' ? 1 : 0, paddingVertical: 8, paddingHorizontal: 8, fontSize: 11, letterSpacing: 0.66, color: colors.text3 }}>
                {c.label}
              </T>
            ),
          )}
        </View>
        {rows.map((e, i) => {
          const on = selected.includes(e.id);
          return (
            <View key={e.id} style={{ flexDirection: 'row', alignItems: 'stretch', borderBottomWidth: 1, borderColor: colors.lineSoft, backgroundColor: on ? colors.card : 'transparent' }}>
              <Pressable accessibilityRole="checkbox" accessibilityLabel={`Seleccionar ${plain(e.text)}`} accessibilityState={{ checked: on }} onPress={(ev) => toggle(e, i, ev)} style={{ width: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Box on={on} />
              </Pressable>
              <T style={{ width: 100, paddingVertical: 12, paddingHorizontal: 8, fontSize: 12, color: colors.text2, alignSelf: 'center' }}>{TYPE_LABEL[e.type]}</T>
              {cell(e, 'text', plain(e.text), 170, true)}
              {e.type === 'grammar' || e.type === 'note' ? <T style={{ width: 170, padding: 12, color: colors.text3, alignSelf: 'center' }}>—</T> : cell(e, 'reading', e.reading ?? '', 170)}
              <View style={{ width: 260, flexGrow: 1 }}>{cell(e, 'meaning', e.meanings.join(', '), 260)}</View>
              <Pressable accessibilityRole="link" onPress={() => router.push(`/leccion/${e.lessonId}`)} style={{ width: 80, paddingHorizontal: 8, justifyContent: 'center' }}>
                <T style={{ fontSize: 13, color: colors.text2 }}>L{lessonNo(e.lessonId) ?? '?'}</T>
              </Pressable>
              <View style={{ width: 160, paddingHorizontal: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
                {(e.tags ?? []).map((t) => (
                  <Pressable key={t} accessibilityRole="button" accessibilityLabel={`Quitar etiqueta ${t}`} onPress={() => act.untagEntry(e.id, t)} style={{ height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: colors.indigoSoft, justifyContent: 'center' }}>
                    <T style={{ fontSize: 11, color: colors.indigo }}>{t}</T>
                  </Pressable>
                ))}
              </View>
              <View style={{ width: 120, paddingHorizontal: 8, justifyContent: 'center' }}>
                <StatusText status={e.status} unsure={e.unsure} />
              </View>
            </View>
          );
        })}
        {rows.length === 0 && <T style={{ padding: 16, color: colors.text3 }}>Ninguna entrada con estos filtros.</T>}
      </View>
    </ScrollView>
  );

  const body = (
    <ScrollView contentContainerStyle={{ paddingVertical: wide ? 28 : 8, paddingHorizontal: wide ? 40 : 16, paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, zIndex: 5 }}>
        {wide && (
          <View>
            <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
              Tabla
            </T>
            <T style={{ fontSize: 13, color: colors.text2 }}>
              {notebook?.name} · {entries.length} entradas
            </T>
          </View>
        )}
        {filters}
      </View>
      {toolbar}
      {table}
      {wide && (
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 14, flexWrap: 'wrap' }}>
          <T style={{ fontSize: 12, color: colors.text3 }}>Clic en una celda para editarla ·</T>
          <Kbd>Mayús</Kbd>
          <T style={{ fontSize: 12, color: colors.text3 }}>+ clic para seleccionar un rango ·</T>
          <Kbd>Intro</Kbd>
          <T style={{ fontSize: 12, color: colors.text3 }}>guarda · clic en una etiqueta la quita</T>
        </View>
      )}
    </ScrollView>
  );

  if (wide) return <WebShell>{body}</WebShell>;
  return (
    <Screen>
      <Header title="Tabla" onBack={() => (router.canGoBack() ? router.back() : router.replace('/lecciones'))} />
      {body}
    </Screen>
  );
}

function Box({ on }: { on: boolean }) {
  return (
    <View style={{ width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: on ? colors.ink : '#C9C6BF', backgroundColor: on ? colors.ink : colors.card, alignItems: 'center', justifyContent: 'center' }}>
      {on && <Icon name="check" size={12} color={colors.paper} strokeWidth={2} />}
    </View>
  );
}

function ToolbarButton({ label, onPress, danger, disabled }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: danger ? colors.vermilion : 'rgba(250,249,246,0.12)', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
      <T style={{ fontSize: 13, color: colors.paper }}>{label}</T>
    </Pressable>
  );
}

type Option = { label: string; on: () => void };

function Dropdown({ options, close }: { options: Option[]; close: () => void }) {
  return (
    <View style={{ position: 'absolute', top: 40, left: 0, zIndex: 20, minWidth: 180, maxHeight: 280, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingVertical: 6, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 14, elevation: 8 }}>
      <ScrollView>
        {options.map((o) => (
          <Pressable
            key={o.label}
            accessibilityRole="menuitem"
            onPress={() => {
              o.on();
              close();
            }}
            style={(state) => ({ paddingVertical: 9, paddingHorizontal: 14, backgroundColor: (state as { hovered?: boolean }).hovered || state.pressed ? colors.paper : 'transparent' })}
          >
            <T style={{ fontSize: 13 }}>{o.label}</T>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function FilterChip({ label, active, open, onPress, options, onClear, close }: { label: string; active: boolean; open: boolean; onPress: () => void; options: Option[]; onClear: () => void; close: () => void }) {
  return (
    <View style={{ zIndex: open ? 10 : 1 }}>
      <Chip label={label} selected={active} onPress={active ? onClear : onPress}>
        <T style={{ fontSize: 13, color: active ? colors.paper : colors.text2 }}>{label}</T>
        {active ? <Icon name="close" size={12} color={colors.paper} /> : <Icon name="chevron" size={12} color={colors.text2} />}
      </Chip>
      {open && <Dropdown options={options} close={close} />}
    </View>
  );
}
