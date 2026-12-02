'use client';

import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import { Input } from '@workspace/ui/components/input';
import { Label } from '@workspace/ui/components/label';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

export function SavePresetDialog({
  defaultName,
  description,
  onOpenChange,
  onSave,
  open,
}: {
  defaultName: string;
  description: string;
  onOpenChange: (open: boolean) => void;
  onSave: (name: string) => boolean;
  open: boolean;
}) {
  const t = useTranslations('presets');
  const tCommon = useTranslations('common');
  const [name, setName] = useState(defaultName);

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('save')}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          className='flex flex-col gap-3'
          onSubmit={(event) => {
            event.preventDefault();
            if (onSave(name)) {
              onOpenChange(false);
            }
          }}
        >
          <div className='flex flex-col gap-1'>
            <Label htmlFor='save-preset-name'>{t('name')}</Label>
            <Input
              id='save-preset-name'
              maxLength={40}
              onChange={(event) => {
                setName(event.target.value);
              }}
              value={name}
            />
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                onOpenChange(false);
              }}
              type='button'
              variant='outline'
            >
              {tCommon('cancel')}
            </Button>
            <Button type='submit'>{t('save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
