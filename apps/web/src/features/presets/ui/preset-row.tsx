'use client';

import type { StudioPreset } from '@workspace/cs2/presets/studio-preset';
import {
  type StudioApplyMode,
  slicesInShare,
} from '@workspace/cs2/share/studio-share';
import { CONFIG_SHARE_SECTIONS } from '@workspace/cs2/share/studio-slices';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { ConfirmAlertDialog } from '@/features/binds/ui/controls/confirm-alert-dialog';

const CONFIG_SLICES = new Set<string>(CONFIG_SHARE_SECTIONS);

function PresetSummary({ preset }: { preset: StudioPreset }) {
  const t = useTranslations('presets');
  const slices = slicesInShare(preset.share);
  const parts: string[] = [];

  if (slices.includes('crosshair')) {
    parts.push(t('summaryCrosshair'));
  }
  if (slices.some((slice) => CONFIG_SLICES.has(slice))) {
    parts.push(t('summarySettings'));
  }
  if (slices.includes('binds')) {
    parts.push(t('summaryBinds', { count: preset.share.binds?.length ?? 0 }));
  }

  return <p className='text-muted-foreground text-xs'>{parts.join(' · ')}</p>;
}

export function PresetRow({
  onApply,
  onRemove,
  onRename,
  preset,
}: {
  onApply: (preset: StudioPreset, mode: StudioApplyMode) => void;
  onRemove: (id: string) => void;
  onRename: (id: string, name: string) => boolean;
  preset: StudioPreset;
}) {
  const t = useTranslations('presets');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(preset.name);
  const saved = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
  }).format(preset.savedAt);

  function submitRename() {
    if (draft.trim() === preset.name) {
      setRenaming(false);
      return;
    }
    if (onRename(preset.id, draft)) {
      setRenaming(false);
    }
  }

  return (
    <div className='border-foreground/10 flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0'>
      {renaming ? (
        <form
          className='flex flex-wrap items-center gap-2'
          onSubmit={(event) => {
            event.preventDefault();
            submitRename();
          }}
        >
          <Input
            aria-label={t('name')}
            maxLength={40}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            value={draft}
          />
          <Button size='sm' type='submit'>
            {t('saveName')}
          </Button>
          <Button
            onClick={() => {
              setDraft(preset.name);
              setRenaming(false);
            }}
            size='sm'
            type='button'
            variant='ghost'
          >
            {tCommon('cancel')}
          </Button>
        </form>
      ) : (
        <div className='flex items-baseline justify-between gap-3'>
          <span className='text-xs font-medium'>{preset.name}</span>
          <span className='text-muted-foreground shrink-0 text-xs'>
            {saved}
          </span>
        </div>
      )}
      <PresetSummary preset={preset} />
      {renaming ? null : (
        <div className='flex flex-wrap gap-2'>
          <Button
            onClick={() => {
              onApply(preset, 'mix');
            }}
            size='sm'
            type='button'
          >
            {t('mix')}
          </Button>
          <ConfirmAlertDialog
            confirmLabel={t('replace')}
            description={t('replaceDescription')}
            destructive={false}
            onConfirm={() => {
              onApply(preset, 'replace');
            }}
            title={t('replaceTitle', { name: preset.name })}
            trigger={<Button size='sm' type='button' variant='outline' />}
          >
            {t('replace')}
          </ConfirmAlertDialog>
          <Button
            onClick={() => {
              setDraft(preset.name);
              setRenaming(true);
            }}
            size='sm'
            type='button'
            variant='ghost'
          >
            {t('rename')}
          </Button>
          <ConfirmAlertDialog
            confirmLabel={t('delete')}
            description={t('deleteDescription', { name: preset.name })}
            onConfirm={() => {
              onRemove(preset.id);
            }}
            title={t('deleteTitle')}
            trigger={<Button size='sm' type='button' variant='ghost' />}
          >
            {t('delete')}
          </ConfirmAlertDialog>
        </div>
      )}
    </div>
  );
}
