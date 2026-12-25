/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MouseEvent, RefObject, useEffect, useRef } from 'react';

interface UseAccessibleDialogOptions {
  onClose: () => void;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Adds standard dialog accessibility: Escape key dismissal, backdrop click closing,
 * and restoring focus to the triggering element when the dialog unmounts.
 */
export function useAccessibleDialog({
  onClose,
  initialFocusRef,
}: UseAccessibleDialogOptions) {
  const onCloseRef = useRef(onClose);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }

    if (initialFocusRef?.current) {
      initialFocusRef.current.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (
        previousFocusRef.current &&
        typeof previousFocusRef.current.focus === 'function' &&
        previousFocusRef.current.isConnected
      ) {
        previousFocusRef.current.focus();
      }
    };
  }, [initialFocusRef]);

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) {
      onCloseRef.current();
    }
  }

  return {
    handleBackdropClick,
  };
}
