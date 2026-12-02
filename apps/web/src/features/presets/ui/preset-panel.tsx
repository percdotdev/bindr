'use client';

import type { StudioSelection } from '@workspace/cs2/share/studio-slices';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import { Label } from '@workspace/ui/components/label';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { usePresetLibrary } from '@/features/presets/hooks/use-preset-library';
import { PresetRow } from '@/features/presets/ui/preset-row';
import { CollapsibleSection } from '@/shared/ui/collapsible-section';

export function PresetPanel({ selection }: { selection: StudioSelection }) {
  const t = useTranslations('presets');
  const { applyPreset, hydrated, presets, remove, rename, saveCurrent } =
    usePresetLibrary();
  const [name, setName] = useState('');

  function save() {
    const saved = saveCurrent(name, selection);
    if (saved) {
      setName('');
    }
  }

  return (
    <CollapsibleSection
      contentClassName='flex flex-col gap-4'
      description={t('description')}
      title={t('title')}
    >
      <form
        className='flex flex-col gap-2 sm:flex-row sm:items-end'
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className='flex min-w-0 flex-1 flex-col gap-1'>
          <Label htmlFor='preset-name'>{t('name')}</Label>
          <Input
            id='preset-name'
            maxLength={40}
            onChange={(event) => {
              setName(event.target.value);
            }}
            placeholder={t('namePlaceholder')}
            value={name}
          />
        </div>
        <Button type='submit'>{t('save')}</Button>
      </form>

      {hydrated && presets.length === 0 ? (
        <p className='text-muted-foreground text-xs'>{t('empty')}</p>
      ) : null}

      {hydrated && presets.length > 0 ? (
        <div className='flex max-h-80 flex-col gap-3 overflow-auto'>
          {presets.map((preset) => (
            <PresetRow
              key={preset.id}
              onApply={applyPreset}
              onRemove={remove}
              onRename={rename}
              preset={preset}
            />
          ))}
        </div>
      ) : null}
    </CollapsibleSection>
  );
}
