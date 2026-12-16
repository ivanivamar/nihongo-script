import { useEffect, type ReactNode } from 'react';

/**
 * A dialog over the page: scrim, Escape and a click outside close it.
 * `sheet` sits at the bottom on the phone (and on the right on a computer).
 */
export function Modal({ label, onClose, children, sheet, scrim = 'var(--scrim)', className }: { label: string; onClose: () => void; children: ReactNode; sheet?: boolean; scrim?: string; className?: string }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div className={sheet ? 'modal sheet' : 'modal'} style={{ background: scrim }} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={label} className={['modal-box', className].filter(Boolean).join(' ')}>
        {children}
      </div>
    </div>
  );
}
