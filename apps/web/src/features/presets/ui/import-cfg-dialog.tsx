'use client';

import {
  type ParsedAutoexec,
  parseAutoexec,
} from '@workspace/cs2/autoexec/import/parse-autoexec';
import { normalizePresetName } from '@workspace/cs2/presets/studio-preset';
import type { StudioApplyMode } from '@workspace/cs2/share/studio-share';
import {
  CONFIG_SHARE_SECTIONS,
  emptySelection,
  type StudioSelection,
} from '@workspace/cs2/share/studio-slices';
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
import { Switch } from '@workspace/ui/components/switch';
import { UploadIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { usePresetLibrary } from '@/features/presets/hooks/use-preset-library';

const MAX_FILE_BYTES = 256_000;
const FILE_EXTENSION = /\.[^.]+$/u;
const FILE_SEPARATORS = /[_-]+/gu;

type ParsedCfg = Extract<ParsedAutoexec, { status: 'ok' }>;

function selectionForImport(includes: ParsedCfg['includes']): StudioSelection {
  const selection = emptySelection(false);
  selection.binds = includes.binds;
  selection.crosshair = includes.crosshair;
  if (includes.config) {
    for (const section of CONFIG_SHARE_SECTIONS) {
      selection[section] = true;
    }
  }
  return selection;
}

function nameFromFile(fileName: string, fallback: string): string {
  const base = fileName
    .replace(FILE_EXTENSION, '')
    .replace(FILE_SEPARATORS, ' ');
  return normalizePresetName(base) ?? fallback;
}

function ImportCfgDialog({
  fileName,
  onClose,
  parsed,
}: {
  fileName: string;
  onClose: () => void;
  parsed: ParsedCfg;
}) {
  const t = useTranslations('presets');
  const { applyImported, saveSnapshot } = usePresetLibrary();
  const [name, setName] = useState(() =>
    nameFromFile(fileName, t('importedDefaultName'))
  );
  const [savePreset, setSavePreset] = useState(true);
  const selection = selectionForImport(parsed.includes);
  const parts: string[] = [];
  if (parsed.includes.crosshair) {
    parts.push(t('summaryCrosshair'));
  }
  if (parsed.includes.config) {
    parts.push(t('summarySettings'));
  }
  if (parsed.includes.binds) {
    parts.push(t('summaryBinds', { count: parsed.binds.length }));
  }

  function run(mode: StudioApplyMode) {
    const snapshot = {
      binds: parsed.binds,
      config: parsed.config,
      crosshair: parsed.crosshair,
    };

    if (savePreset && !saveSnapshot(name, snapshot, selection)) {
      return;
    }

    applyImported(snapshot, selection, mode);
    onClose();
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      open
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('importTitle')}</DialogTitle>
          <DialogDescription>{t('importDescription')}</DialogDescription>
        </DialogHeader>
        <p className='text-xs'>{parts.join(' · ')}</p>
        <div className='flex items-center justify-between gap-4'>
          <Label htmlFor='import-save-preset'>{t('saveSwitch')}</Label>
          <Switch
            checked={savePreset}
            id='import-save-preset'
            onCheckedChange={(checked) => {
              setSavePreset(checked === true);
            }}
          />
        </div>
        {savePreset ? (
          <div className='flex flex-col gap-1'>
            <Label htmlFor='import-preset-name'>{t('name')}</Label>
            <Input
              id='import-preset-name'
              maxLength={40}
              onChange={(event) => {
                setName(event.target.value);
              }}
              value={name}
            />
          </div>
        ) : null}
        <DialogFooter>
          <Button
            onClick={() => {
              run('replace');
            }}
            type='button'
            variant='outline'
          >
            {t('replace')}
          </Button>
          <Button
            onClick={() => {
              run('mix');
            }}
            type='button'
          >
            {t('mix')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ImportCfgButton() {
  const t = useTranslations('autoexec');
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{
    fileName: string;
    nonce: number;
    parsed: ParsedCfg;
  } | null>(null);

  async function onFile(file: File) {
    if (file.size > MAX_FILE_BYTES) {
      toast.error(t('toastImportFailed'));
      return;
    }

    const parsed = parseAutoexec(await file.text());
    if (parsed.status !== 'ok') {
      toast.error(
        parsed.status === 'empty'
          ? t('toastImportEmpty')
          : t('toastImportFailed')
      );
      return;
    }

    setPending({ fileName: file.name, nonce: Date.now(), parsed });
  }

  return (
    <>
      <input
        accept='.cfg,text/plain'
        aria-label={t('import')}
        className='sr-only'
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.currentTarget.value = '';
          if (!file) {
            return;
          }
          onFile(file).catch(() => {
            toast.error(t('toastImportFailed'));
          });
        }}
        ref={inputRef}
        type='file'
      />
      <Button
        onClick={() => {
          inputRef.current?.click();
        }}
        type='button'
      >
        <UploadIcon data-icon='inline-start' />
        {t('import')}
      </Button>
      {pending ? (
        <ImportCfgDialog
          fileName={pending.fileName}
          key={pending.nonce}
          onClose={() => {
            setPending(null);
          }}
          parsed={pending.parsed}
        />
      ) : null}
    </>
  );
}
