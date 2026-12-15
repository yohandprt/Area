import { type RefObject, useEffect, useEffectEvent } from 'react'

// Ferme un menu ouvert avec Échap ou par un clic en dehors de « box » (le bouton et son menu).
// Avec Échap, le focus revient sur le bouton qui ouvre le menu (le premier bouton de « box »).
export function useDismiss(open: boolean, close: () => void, box: RefObject<HTMLElement | null>) {
  const onClose = useEffectEvent(close)

  useEffect(() => {
    if (!open) return
    const onEvent = (event: KeyboardEvent | PointerEvent) => {
      if (event instanceof KeyboardEvent && event.key === 'Escape') {
        onClose()
        box.current?.querySelector('button')?.focus()
      } else if (event instanceof PointerEvent && !box.current?.contains(event.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('keydown', onEvent)
    document.addEventListener('pointerdown', onEvent)
    return () => {
      document.removeEventListener('keydown', onEvent)
      document.removeEventListener('pointerdown', onEvent)
    }
  }, [open, box])
}
