import { useState } from 'react';
import { Modal } from '@/components/modal';

interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  message: string;
  warning?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmDisabled?: boolean;
  /** Optional third action (primary button) — e.g. "keep content" vs. delete. */
  alternativeLabel?: string;
  onAlternative?: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * SweetAlert2-style delete confirmation (legacy parity):
 * "Are you sure?" / "You won't be able to revert this!" / "Yes, delete it!"
 */
export function ConfirmDialog({
  open,
  title = 'Are you sure?',
  message,
  warning = "You won't be able to revert this!",
  confirmLabel = 'Yes, delete it!',
  cancelLabel = 'Cancel',
  confirmDisabled = false,
  alternativeLabel,
  onAlternative,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [busyAction, setBusyAction] = useState<'confirm' | 'alternative' | null>(null);

  const run = async (action: 'confirm' | 'alternative') => {
    setBusyAction(action);
    try {
      await (action === 'confirm' ? onConfirm() : onAlternative?.());
    } finally {
      setBusyAction(null);
    }
  };

  const busy = busyAction !== null;

  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <div className="vp-confirm">
        <div className="vp-confirm-icon" aria-hidden="true">⚠</div>
        <p className="vp-confirm-message">{message}</p>
        {warning && <p className="vp-confirm-warning">{warning}</p>}
      </div>
      <div className="vp-confirm-actions">
        <button type="button" className="vp-btn vp-btn-ghost" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </button>
        {alternativeLabel && onAlternative && (
          <button
            type="button"
            className="vp-btn vp-btn-primary"
            onClick={() => void run('alternative')}
            disabled={busy || confirmDisabled}
          >
            {busyAction === 'alternative' ? 'Working…' : alternativeLabel}
          </button>
        )}
        <button
          type="button"
          className="vp-btn vp-btn-danger"
          onClick={() => void run('confirm')}
          disabled={busy || confirmDisabled}
        >
          {busyAction === 'confirm' ? 'Deleting…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
