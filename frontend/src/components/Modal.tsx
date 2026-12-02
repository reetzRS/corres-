import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props { open: boolean; title: string; onClose(): void; children: ReactNode; drawer?: boolean; locked?: boolean }

/** Native dialog supplies focus trapping, Escape semantics and focus restoration. */
export function Modal({ open, title, onClose, children, drawer, locked }: Props) {
  const reference = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = reference.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return <dialog ref={reference} className={drawer ? 'modal modal--drawer' : 'modal'} aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); if (!locked) onClose(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget || locked) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onClose();
    }}>
    <h2 id={titleId} className="sr-only">{title}</h2>
    <button type="button" className="icon-button modal__close" aria-label={`Fechar ${title}`} onClick={onClose} disabled={locked}><X size={22} /></button>
    {children}
  </dialog>;
}
