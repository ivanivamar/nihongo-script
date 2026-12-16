import type { ButtonHTMLAttributes, ReactNode } from 'react';

import type { EntryStatus, EntryType } from '@/data/types';
import { Icon, type IconName } from './Icon';

/* ---------- buttons ---------- */

type BtnProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'sm' | 'xs';
  icon?: IconName;
  trailing?: ReactNode;
  block?: boolean;
};

export function Button({ label, variant = 'secondary', size = 'md', icon, trailing, block, className, ...rest }: BtnProps) {
  const cls = ['btn', variant, size !== 'md' && size, block && 'block', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} {...rest}>
      {icon && <Icon name={icon} size={size === 'md' ? 18 : 16} />}
      <span>{label}</span>
      {trailing}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  onClick,
  active,
  bordered,
  disabled,
  color,
  size = 44,
  className,
}: {
  icon: IconName;
  label: string;
  onClick?: () => void;
  active?: boolean;
  bordered?: boolean;
  disabled?: boolean;
  color?: string;
  size?: number;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={['icon-btn', active && 'active', bordered && 'bordered', className].filter(Boolean).join(' ')}
      style={{ width: size, height: size, color }}
    >
      <Icon name={icon} />
    </button>
  );
}

export function Chip({ label, selected, onClick, children }: { label: string; selected?: boolean; onClick?: () => void; children?: ReactNode }) {
  return (
    <button type="button" className={selected ? 'chip on' : 'chip'} aria-pressed={selected} onClick={onClick}>
      {children ?? label}
    </button>
  );
}

/** On / off switch in ink and paper. */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={value} aria-label={label} className="switch" onClick={() => onChange(!value)} />;
}

/** Phone page header: back button and title. */
export function PageHeader({ title, onBack, right }: { title?: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="page-header">
      {onBack ? <IconButton icon="back" label="Volver" onClick={onBack} /> : <span style={{ width: 12 }} />}
      <h1>{title}</h1>
      {right}
    </header>
  );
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

export function StatusDot({ status, unsure }: { status: EntryStatus; unsure?: boolean }) {
  return <span className={`dot ${unsure ? 'unsure' : status}`} aria-label={unsure ? 'Dudosa' : STATUS_LABEL[status]} role="img" />;
}

export function StatusText({ status, unsure }: { status: EntryStatus; unsure?: boolean }) {
  return (
    <span className={`status ${unsure ? '' : status}`}>
      <StatusDot status={status} unsure={unsure} />
      {unsure ? 'dudosa' : STATUS_LABEL[status]}
    </span>
  );
}

export function AIMarker({ onRegenerate, onLock, locked }: { onRegenerate?: () => void; onLock?: () => void; locked?: boolean }) {
  return (
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <span className="ai-tag">
        <Icon name="sparkle" size={12} />
        Generado por IA
      </span>
      <span className="row" style={{ gap: 4 }}>
        {onRegenerate && <IconButton icon="regenerate" label="Regenerar" size={36} color="var(--text-2)" onClick={onRegenerate} disabled={locked} />}
        {onLock && <IconButton icon="lock" label={locked ? 'Desbloquear contenido' : 'Bloquear contenido'} size={36} color={locked ? 'var(--ink)' : 'var(--text-2)'} onClick={onLock} />}
      </span>
    </div>
  );
}

export function EmptyState({ glyph, title, body, children }: { glyph: string; title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <span className="glyph" aria-hidden="true">
        {glyph}
      </span>
      <h2>{title}</h2>
      {body && <p>{body}</p>}
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="eyebrow">{children}</span>;
}
