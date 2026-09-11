import { useEffect, useRef, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

/** Accessible dialog wrapper for create/edit forms (legacy parity: modals, not pages). */
export function Modal({ open, title, onClose, children, footer, wide }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Latest-callback ref: parents pass inline onClose handlers (new identity
  // every render). Depending on onClose directly made this effect re-run on
  // every keystroke and steal focus from the active input via the focus()
  // call below. The ref keeps the effect keyed to `open` transitions only.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    dialogRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="vp-modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`vp-modal ${wide ? 'vp-modal-wide' : ''}`}
      >
        <div className="vp-modal-header">
          <h2 className="vp-modal-title">{title}</h2>
          <button
            type="button"
            className="vp-modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>
        <div className="vp-modal-body">{children}</div>
        {footer && <div className="vp-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
