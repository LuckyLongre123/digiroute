'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DIGIPIN_ALLOWED_DIGITS,
  DIGIPIN_ALLOWED_LETTERS,
  DIGIPIN_CODE_LENGTH,
} from '@/lib/digipin';

export interface DigipinInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Valid DIGIPIN Info Modal matching ConfirmationModal's exact 4px utilitarian Dialog design.
 */
export function DigipinInfoModal({ isOpen, onClose }: DigipinInfoModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="border-border bg-card transform-gpu rounded-[4px] border p-5 font-sans shadow-xl will-change-[transform,opacity] sm:max-w-md"
        showCloseButton={true}
      >
        <DialogHeader className="gap-2 text-left font-sans">
          <DialogTitle className="text-foreground font-sans text-base font-bold tracking-tight md:text-lg">
            What is a valid DIGIPIN?
          </DialogTitle>
          <DialogDescription className="text-muted-foreground pt-1 font-sans text-xs leading-relaxed md:text-sm">
            A DIGIPIN is a{' '}
            <span className="text-foreground font-semibold">
              {DIGIPIN_CODE_LENGTH}-character
            </span>{' '}
            grid code in{' '}
            <span className="text-foreground font-mono font-semibold">
              XXX-XXX-XXXX
            </span>{' '}
            format (e.g.{' '}
            <span className="text-foreground font-mono font-semibold">
              39J-M99-P923
            </span>
            ).
          </DialogDescription>
        </DialogHeader>

        <div className="border-border bg-muted/40 space-y-2 rounded-[4px] border p-3 font-sans text-xs leading-relaxed">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-muted-foreground font-medium">
              Allowed digits
            </span>
            <span className="text-foreground font-mono font-semibold">
              {DIGIPIN_ALLOWED_DIGITS}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-muted-foreground font-medium">
              Allowed letters
            </span>
            <span className="text-foreground font-mono font-semibold">
              {DIGIPIN_ALLOWED_LETTERS}
            </span>
          </div>
          <p className="border-border/70 text-muted-foreground border-t pt-2 text-[11px] leading-relaxed">
            <span className="text-foreground font-mono font-semibold">
              0, 1, O, I
            </span>{' '}
            and all other letters are excluded by India Post to prevent
            look-alike confusion. Hyphens and spaces are ignored automatically.
          </p>
        </div>

        <div className="border-border mt-4 flex w-full justify-end border-t pt-4 font-sans">
          <button
            type="button"
            onClick={onClose}
            className="bg-primary text-primary-foreground hover:bg-primary/90 flex w-full cursor-pointer items-center justify-center rounded-[4px] px-4 py-2 font-sans text-xs font-semibold shadow-xs transition-[transform,opacity] duration-150 ease-out active:scale-[0.98] sm:w-auto md:text-sm"
          >
            Got it
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
