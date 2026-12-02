'use client';

import {
  createStudioPreset,
  MAX_PRESETS,
  normalizePresetName,
  parseStoredPresets,
  type StudioPreset,
  serializeStudioPreset,
} from '@workspace/cs2/presets/studio-preset';
import type { StudioSnapshot } from '@workspace/cs2/share/studio-share';
import type { StudioSelection } from '@workspace/cs2/share/studio-slices';
import { create } from 'zustand';

import { readStudioDraft, writeStudioDraft } from '@/shared/lib/studio-draft';

export type PresetSaveStatus =
  | 'empty'
  | 'invalid-name'
  | 'ok'
  | 'too-big'
  | 'too-many';

interface PresetStore {
  hydrate: () => void;
  hydrated: boolean;
  presets: StudioPreset[];
  remove: (id: string) => void;
  rename: (id: string, name: string) => 'invalid-name' | 'missing' | 'ok';
  saveSnapshot: (
    name: string,
    snapshot: StudioSnapshot,
    selection: StudioSelection
  ) => PresetSaveStatus;
}

export const usePresetStore = create<PresetStore>((set, get) => ({
  hydrate: () => {
    if (get().hydrated) {
      return;
    }

    const stored = readStudioDraft('presets', parseStoredPresets);
    set({
      hydrated: true,
      presets: stored ?? get().presets,
    });
  },
  hydrated: false,
  presets: [],

  remove: (id) => {
    set({
      presets: get().presets.filter((preset) => preset.id !== id),
    });
  },

  rename: (id, name) => {
    const normalized = normalizePresetName(name);
    if (!normalized) {
      return 'invalid-name';
    }

    const { presets } = get();
    const index = presets.findIndex((preset) => preset.id === id);
    const current = presets[index];
    if (!current) {
      return 'missing';
    }
    if (current.name === normalized) {
      return 'ok';
    }

    const next = presets.slice();
    next[index] = { ...current, name: normalized };
    set({ presets: next });
    return 'ok';
  },

  saveSnapshot: (name, snapshot, selection) => {
    get().hydrate();
    if (get().presets.length >= MAX_PRESETS) {
      return 'too-many';
    }

    const created = createStudioPreset({
      id: crypto.randomUUID(),
      name,
      savedAt: Date.now(),
      selection,
      snapshot,
    });
    if (created.status !== 'ok') {
      return created.status;
    }

    set({ presets: [created.preset, ...get().presets] });
    return 'ok';
  },
}));

usePresetStore.subscribe((state, previous) => {
  if (!(state.hydrated && state.presets !== previous.presets)) {
    return;
  }

  writeStudioDraft(
    'presets',
    state.presets.flatMap((preset) => {
      const record = serializeStudioPreset(preset);
      return record ? [record] : [];
    })
  );
});
