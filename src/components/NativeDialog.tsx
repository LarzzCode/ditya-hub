import React, { useCallback, useEffect, useId, useRef } from 'react';

interface NativeDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

let cachedDisplayTransitionSupport: boolean | undefined;
function supportsTopLayerExit(): boolean {
  if (typeof window === 'undefined' || !document.body) return false;
  if (!window.CSS?.supports?.('overlay', 'auto')) return false;
  if (cachedDisplayTransitionSupport !== undefined) return cachedDisplayTransitionSupport;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete')) {
    cachedDisplayTransitionSupport = false;
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  void getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedDisplayTransitionSupport = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedDisplayTransitionSupport;
}

export const NativeDialog: React.FC<NativeDialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);
  const closingRef = useRef(false);

  const requestAnimatedClose = useCallback(async () => {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open || closingRef.current) return;
    closingRef.current = true;

    const isLite =
      typeof document !== 'undefined' &&
      document.documentElement?.getAttribute('data-perf') === 'lite';

    if (!supportsTopLayerExit() && !isLite && typeof dialog.getAnimations === 'function') {
      dialog.setAttribute('data-closing', '');
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => window.setTimeout(resolve, 260)),
        ]);
      }
      dialog.removeAttribute('data-closing');
    }

    closingRef.current = false;
    if (typeof dialog.close === 'function') {
      if (dialog.open) dialog.close();
    } else if (dialog.hasAttribute('open')) {
      dialog.removeAttribute('open');
      onClose();
    }
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.removeAttribute('data-closing');
      closingRef.current = false;
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } else if (!open && dialog.open && !closingRef.current) {
      void requestAnimatedClose();
    }
  }, [open, requestAnimatedClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleNativeClose = () => {
      dialog.returnValue = '';
      dialog.removeAttribute('data-closing');
      closingRef.current = false;
      onClose();
    };

    const handleCancel = (e: Event) => {
      e.preventDefault();
      void requestAnimatedClose();
    };

    dialog.addEventListener('close', handleNativeClose);
    dialog.addEventListener('cancel', handleCancel);

    const hasNativeClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutsideRef.current = isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutsideRef.current && isOutside(e)) {
        void requestAnimatedClose();
      }
      pressedOutsideRef.current = false;
    };

    if (!hasNativeClosedBy) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleNativeClose);
      dialog.removeEventListener('cancel', handleCancel);
      if (!hasNativeClosedBy) {
        dialog.removeEventListener('pointerdown', handlePointerDown);
        dialog.removeEventListener('pointerup', handlePointerUp);
      }
    };
  }, [onClose, requestAnimatedClose]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
      aria-labelledby={titleId}
      className="dh-dialog"
    >
      <div className="dh-dialog-inner">
        <div className="dh-dialog-header">
          <div>
            <h1 id={titleId} className="dh-dialog-title">
              {title}
            </h1>
            {subtitle ? <p className="dh-dialog-subtitle">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={() => void requestAnimatedClose()}
            className="dh-icon-btn"
            aria-label="Tutup jendela"
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M5 5L15 15M15 5L5 15"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        <div className="dh-dialog-body">{children}</div>
      </div>
    </dialog>
  );
};
