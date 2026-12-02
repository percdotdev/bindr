'use client';

import { retainMatchingRecommendations } from '@workspace/cs2/config/recommended/apply';
import type { StudioPreset } from '@workspace/cs2/presets/studio-preset';
import {
  applyStudioShare,
  parseStudioShare,
  pickStudioShare,
  type StudioApplyMode,
  type StudioShare,
  type StudioSnapshot,
  slicesInShare,
} from '@workspace/cs2/share/studio-share';
import {
  type StudioSelection,
  selectionWith,
} from '@workspace/cs2/share/studio-slices';

import { useBindStore } from '@/features/binds/lib/storage/bind-store';
import { useConfigStore } from '@/features/config/lib/storage/config-store';
import { useCrosshairStore } from '@/features/crosshair/lib/storage/crosshair-store';

export type StudioApplyResult = 'applied' | 'empty' | 'unchanged';

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }

  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return false;
    }
  }

  return true;
}

export function readStudioSnapshot(): StudioSnapshot {
  useCrosshairStore.getState().hydrate(null);
  useConfigStore.getState().hydrate();
  useBindStore.getState().hydrate();

  return {
    binds: useBindStore.getState().binds,
    config: useConfigStore.getState().config,
    crosshair: useCrosshairStore.getState().crosshair,
  };
}

function commitStudioSnapshot(
  current: StudioSnapshot,
  next: StudioSnapshot
): boolean {
  let changed = false;

  if (next.crosshair !== current.crosshair) {
    useCrosshairStore.getState().replaceCrosshair(next.crosshair);
    changed = true;
  }
  if (next.config !== current.config) {
    useConfigStore.getState().replaceConfig(next.config);
    changed = true;
  }
  if (next.binds !== current.binds) {
    useBindStore.getState().replaceBinds(next.binds);
    changed = true;
  }

  return changed;
}

export function applyShareSelection(
  share: StudioShare,
  selection: StudioSelection,
  mode: StudioApplyMode,
  recommendations?: readonly string[]
): StudioApplyResult {
  const present = slicesInShare(share);
  if (!present.some((slice) => selection[slice])) {
    return 'empty';
  }

  const current = readStudioSnapshot();
  let applied = applyStudioShare(current, share, selection, mode);

  if (
    mode === 'replace' &&
    recommendations &&
    !sameIds(applied.config.enabledRecommendations, recommendations)
  ) {
    applied = {
      ...applied,
      config: {
        ...applied.config,
        enabledRecommendations: [...recommendations],
      },
    };
  }

  const config = retainMatchingRecommendations(applied.config);
  const next = config === applied.config ? applied : { ...applied, config };
  return commitStudioSnapshot(current, next) ? 'applied' : 'unchanged';
}

export function applyStoredPreset(
  preset: StudioPreset,
  mode: StudioApplyMode
): StudioApplyResult {
  return applyShareSelection(
    preset.share,
    selectionWith(slicesInShare(preset.share), true),
    mode,
    preset.recommendations
  );
}

export function applySnapshot(
  snapshot: StudioSnapshot,
  selection: StudioSelection,
  mode: StudioApplyMode
): StudioApplyResult {
  const wire = pickStudioShare(snapshot, selection);
  if (!wire) {
    return 'empty';
  }

  const share = parseStudioShare(wire);
  if (!share) {
    return 'empty';
  }

  return applyShareSelection(
    share,
    selection,
    mode,
    snapshot.config.enabledRecommendations
  );
}
