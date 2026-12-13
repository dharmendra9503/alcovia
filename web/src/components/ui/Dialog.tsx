import { useEffect, useRef, type ReactNode } from 'react';

/**
 * A modal dialog (native <dialog>: focus is trapped, Esc closes it).
 * Used for actions that need a reason or a choice before they run.
 */
export function Dialog({
  isOpen,
  title,
  description,
  onClose,
  children,
}: {
  isOpen: boolean;
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-full max-w-md rounded-2xl bg-white p-0 shadow-2xl ring-1 ring-ink-200 backdrop:bg-forest-950/50 backdrop:backdrop-blur-[1px]"
    >
      <div className="p-6">
        <h2 className="text-lg font-semibold text-ink-900">{title}</h2>
        {description && <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{description}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </dialog>
  );
}
