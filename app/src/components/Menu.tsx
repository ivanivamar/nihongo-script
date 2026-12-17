import { useEffect, useRef, useState, type ReactNode } from 'react';

export type MenuOption = { label: string; on: () => void; danger?: boolean };

/** A trigger plus a small dropdown list; closes on pick, outside click or Escape. */
export function Menu({ trigger, options, align = 'left' }: { trigger: (open: boolean, toggle: () => void) => ReactNode; options: MenuOption[]; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div className="menu-wrap" ref={ref}>
      {trigger(open, () => setOpen((o) => !o))}
      {open && (
        <div className="menu" role="menu" style={align === 'right' ? { right: 0 } : { left: 0 }}>
          {options.map((o) => (
            <button
              key={o.label}
              type="button"
              role="menuitem"
              className={o.danger ? 'danger' : undefined}
              onClick={() => {
                o.on();
                setOpen(false);
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
