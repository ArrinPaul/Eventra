'use client';

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button, type ButtonProps } from '@/components/ui/button';

interface ConfirmButtonProps extends Omit<ButtonProps, 'onClick' | 'title'> {
  title: string;
  description?: string;
  action: string;
  onConfirm: () => void;
}

/** A button that asks first. For anything that cannot be taken back. */
export function ConfirmButton({ title, description, action, onConfirm, ...button }: ConfirmButtonProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button {...button} /></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description ?? 'This cannot be undone.'}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
