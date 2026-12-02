'use client';

import {
  MAX_PRESETS,
  normalizePresetName,
  type StudioPreset,
} from '@workspace/cs2/presets/studio-preset';
import type {
  StudioApplyMode,
  StudioShare,
  StudioSnapshot,
} from '@workspace/cs2/share/studio-share';
import type { StudioSelection } from '@workspace/cs2/share/studio-slices';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import {
  applyShareSelection,
  applySnapshot,
  applyStoredPreset,
  readStudioSnapshot,
  type StudioApplyResult,
} from '@/features/presets/lib/apply-studio';
import {
  type PresetSaveStatus,
  usePresetStore,
} from '@/features/presets/lib/preset-store';
import { useMountEffect } from '@/shared/hooks/use-mount-effect';

export function usePresetLibrary() {
  const t = useTranslations('presets');
  const hydrate = usePresetStore((state) => state.hydrate);
  const hydrated = usePresetStore((state) => state.hydrated);
  const presets = usePresetStore((state) => state.presets);

  useMountEffect(hydrate);

  function reportSave(status: PresetSaveStatus) {
    if (status === 'ok') {
      toast.success(t('saved'));
      return;
    }

    if (status === 'too-many') {
      toast.error(t('tooMany', { count: MAX_PRESETS }));
      return;
    }

    const message = {
      empty: t('emptySelection'),
      'invalid-name': t('invalidName'),
      'too-big': t('tooBig'),
    }[status];
    toast.error(message);
  }

  function reportApply(mode: StudioApplyMode, result: StudioApplyResult) {
    if (result === 'empty') {
      toast.error(t('emptySelection'));
      return;
    }

    if (result === 'unchanged') {
      toast(t(mode === 'mix' ? 'mixUnchanged' : 'replaceUnchanged'));
      return;
    }

    toast.success(t(mode === 'mix' ? 'mixed' : 'replaced'));
  }

  function saveSnapshot(
    name: string,
    snapshot: StudioSnapshot,
    selection: StudioSelection
  ) {
    const status = usePresetStore
      .getState()
      .saveSnapshot(name, snapshot, selection);
    reportSave(status);
    return status === 'ok';
  }

  function saveCurrent(name: string, selection: StudioSelection) {
    return saveSnapshot(name, readStudioSnapshot(), selection);
  }

  function applyPreset(preset: StudioPreset, mode: StudioApplyMode) {
    reportApply(mode, applyStoredPreset(preset, mode));
  }

  function applyShare(
    share: StudioShare,
    selection: StudioSelection,
    mode: StudioApplyMode
  ) {
    reportApply(mode, applyShareSelection(share, selection, mode));
  }

  function applyImported(
    snapshot: StudioSnapshot,
    selection: StudioSelection,
    mode: StudioApplyMode
  ) {
    reportApply(mode, applySnapshot(snapshot, selection, mode));
  }

  function rename(id: string, name: string) {
    const current = usePresetStore
      .getState()
      .presets.find((preset) => preset.id === id);
    const status = usePresetStore.getState().rename(id, name);
    if (status === 'invalid-name') {
      toast.error(t('invalidName'));
      return false;
    }
    if (status === 'ok' && current?.name !== normalizePresetName(name)) {
      toast.success(t('renamed'));
    }
    return status === 'ok';
  }

  function remove(id: string) {
    usePresetStore.getState().remove(id);
    toast.success(t('deleted'));
  }

  return {
    applyImported,
    applyPreset,
    applyShare,
    hydrated,
    presets,
    remove,
    rename,
    saveCurrent,
    saveSnapshot,
  };
}
