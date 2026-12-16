import { createContext, ReactNode, useContext } from 'react';
import {
  Platform,
  Pressable,
  PressableProps,
  ScrollView,
  StyleProp,
  StyleSheet,
  Switch,
  SwitchProps,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, IconName } from './Icon';
import type { EntryStatus, EntryType } from '@/data/types';
import { colors, sans, serif } from '@/theme';

/* ---------- layout ---------- */

/** Desktop layouts kick in on wide windows (web on a computer). */
export function useWide() {
  const { width } = useWindowDimensions();
  return width >= 1024;
}

/** Paper background with safe areas. On wide web screens phone screens sit in a centred column. */
/** Wraps desktop pages in the web top bar; provided by the root layout. */
export const DesktopShell = createContext<(children: ReactNode) => ReactNode>((c) => c);

/**
 * A phone screen. On desktop, `page` (default) shows it under the web top bar across the full
 * width; `focus` is full screen with no top bar.
 */
export function Screen({ children, style, edges = ['top', 'bottom'], mode = 'page' }: { children: ReactNode; style?: StyleProp<ViewStyle>; edges?: ('top' | 'bottom')[]; mode?: 'page' | 'focus' }) {
  const wide = useWide();
  const shell = useContext(DesktopShell);
  const body = (
    <SafeAreaView edges={edges} style={styles.screen}>
      <View style={[styles.column, wide && styles.columnWide, style]}>{children}</View>
    </SafeAreaView>
  );
  return wide && mode === 'page' ? shell(body) : body;
}

export function T({ style, weight = 300, ...rest }: TextProps & { weight?: 200 | 300 | 400 | 500 }) {
  return <Text {...rest} style={[sans(weight), { color: colors.ink, fontSize: 14 }, style]} />;
}

export function Serif({ style, weight = 200, ...rest }: TextProps & { weight?: 200 | 300 }) {
  return <Text {...rest} style={[serif(weight), { color: colors.ink }, style]} />;
}

export function Eyebrow({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <T style={[{ fontSize: 11, letterSpacing: 0.66, color: colors.text3 }, style]}>{children}</T>;
}

/* ---------- buttons ---------- */

type BtnProps = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  height?: number;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  trailing?: ReactNode;
};

export function Button({ label, variant = 'secondary', icon, height = 48, style, textStyle, trailing, ...rest }: BtnProps) {
  const fg = variant === 'primary' ? colors.paper : variant === 'danger' ? colors.vermilionDark : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      {...rest}
      style={({ pressed }) => [
        styles.btn,
        { height, borderRadius: height / 2 },
        variant === 'primary' && { backgroundColor: colors.ink },
        variant === 'secondary' && { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
        (variant === 'ghost' || variant === 'danger') && { backgroundColor: 'transparent' },
        pressed && { opacity: 0.75 },
        rest.disabled && { opacity: 0.4 },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={18} color={fg} />}
      <T weight={variant === 'primary' ? 400 : 300} style={[{ color: fg, fontSize: 14 }, textStyle]} numberOfLines={1}>
        {label}
      </T>
      {trailing}
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  active,
  color,
  size = 44,
  bordered,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  active?: boolean;
  color?: string;
  size?: number;
  bordered?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
        active && { backgroundColor: colors.ink },
        bordered && { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
        pressed && { opacity: 0.7 },
        disabled && { opacity: 0.35 },
      ]}
    >
      <Icon name={icon} color={active ? colors.paper : color ?? colors.ink} />
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  style,
  children,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected ? { backgroundColor: colors.ink, borderColor: colors.ink } : { backgroundColor: colors.card },
        pressed && { opacity: 0.75 },
        style,
      ]}
    >
      {children ?? <T style={{ fontSize: 13, color: selected ? colors.paper : colors.text2 }}>{label}</T>}
    </Pressable>
  );
}

export function Header({ title, onBack, right, backLabel = 'Volver', center }: { title?: string; onBack?: () => void; right?: ReactNode; backLabel?: string; center?: boolean }) {
  return (
    <View style={styles.header}>
      {onBack ? <IconButton icon="back" label={backLabel} onPress={onBack} /> : <View style={{ width: 12 }} />}
      {title ? (
        <T
          weight={center ? 300 : 400}
          style={[{ fontSize: center ? 12 : 17, flex: 1 }, center && { textAlign: 'center', color: colors.text3 }]}
          numberOfLines={1}
        >
          {title}
        </T>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {right}
    </View>
  );
}

/** Switch in ink and paper colours on both platforms. */
export function Toggle(props: SwitchProps) {
  const web = Platform.OS === 'web' ? ({ activeThumbColor: colors.card, activeTrackColor: colors.ink } as object) : {};
  return <Switch trackColor={{ true: colors.ink, false: colors.line }} thumbColor={colors.card} {...web} {...props} />;
}

/* ---------- small pieces ---------- */

export const TYPE_LABEL: Record<EntryType, string> = {
  word: 'Palabra',
  kanji: 'Kanji',
  sentence: 'Frase',
  grammar: 'Gramática',
  expression: 'Expresión',
  note: 'Nota',
};
export const TYPE_SHORT: Record<EntryType, string> = { ...TYPE_LABEL, expression: 'Expr.' };

export const STATUS_LABEL: Record<EntryStatus, string> = { new: 'nueva', learning: 'aprendiendo', known: 'sabida' };

export function StatusDot({ status, unsure, size = 6 }: { status: EntryStatus; unsure?: boolean; size?: number }) {
  const label = unsure ? 'Dudosa' : STATUS_LABEL[status];
  const color = status === 'learning' ? colors.indigo : status === 'known' ? colors.grey : colors.vermilion;
  return (
    <View
      accessibilityLabel={label}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: unsure ? 'transparent' : color,
        borderWidth: unsure ? 1 : 0,
        borderColor: colors.vermilion,
      }}
    />
  );
}

export function StatusText({ status, unsure }: { status: EntryStatus; unsure?: boolean }) {
  const color = unsure || status === 'new' ? colors.vermilionDark : status === 'learning' ? colors.indigo : colors.text3;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <StatusDot status={status} unsure={unsure} />
      <T style={{ fontSize: 12, color }}>{unsure ? 'dudosa' : STATUS_LABEL[status]}</T>
    </View>
  );
}

export function AIMarker({ onRegenerate, onLock, locked }: { onRegenerate?: () => void; onLock?: () => void; locked?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={styles.aiTag}>
        <Icon name="sparkle" size={12} color={colors.indigo} />
        <T weight={400} style={{ fontSize: 11, color: colors.indigo }}>
          Generado por IA
        </T>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {onRegenerate && <IconButton icon="regenerate" label="Regenerar" size={36} color={colors.text2} onPress={onRegenerate} disabled={locked} />}
        {onLock && <IconButton icon="lock" label={locked ? 'Desbloquear contenido' : 'Bloquear contenido'} size={36} color={locked ? colors.ink : colors.text2} onPress={onLock} />}
      </View>
    </View>
  );
}

export function EmptyState({ glyph, title, body, children }: { glyph: string; title: string; body?: string; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Serif style={{ fontSize: 84, lineHeight: 96 }}>{glyph}</Serif>
      <T weight={200} style={{ fontSize: 22, marginTop: 8, textAlign: 'center' }}>
        {title}
      </T>
      {body ? <T style={{ fontSize: 14, lineHeight: 22, color: colors.text2, textAlign: 'center', maxWidth: 300 }}>{body}</T> : null}
      {children ? <View style={{ marginTop: 14, gap: 8, width: '100%', maxWidth: 300 }}>{children}</View> : null}
    </View>
  );
}

export function Card({ children, style, dark }: { children: ReactNode; style?: StyleProp<ViewStyle>; dark?: boolean }) {
  return <View style={[styles.card, dark && { backgroundColor: colors.ink, borderColor: colors.ink }, style]}>{children}</View>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <View style={styles.kbd}>
      <T style={{ fontSize: 11, color: colors.text2 }}>{children}</T>
    </View>
  );
}

export function Scroll({ children, style, contentStyle }: { children: ReactNode; style?: StyleProp<ViewStyle>; contentStyle?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView style={[{ flex: 1 }, style]} contentContainerStyle={contentStyle} showsVerticalScrollIndicator={Platform.OS === 'web'}>
      {children}
    </ScrollView>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  column: { flex: 1, width: '100%' },
  columnWide: { maxWidth: '100%', paddingHorizontal: 16, paddingTop: 8 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  header: { height: 60, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  aiTag: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 24, paddingHorizontal: 8, borderRadius: 6, backgroundColor: colors.indigoSoft },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16 },
  kbd: { borderWidth: 1, borderColor: colors.line, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1, backgroundColor: colors.card },
});
