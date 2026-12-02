import { DEFAULT_CONFIG } from '@workspace/cs2/config/model/default-config';
import { DEFAULT_CROSSHAIR } from '@workspace/cs2/crosshair/model/default-crosshair';
import {
  parseStudioShare,
  pickStudioShare,
  type StudioShare,
  type StudioSnapshot,
  slicesInShare,
} from '@workspace/cs2/share/studio-share';
import {
  type StudioSelection,
  selectionWith,
} from '@workspace/cs2/share/studio-slices';

export const MAX_PRESETS = 24;
export const MAX_PRESET_NAME = 40;

const MAX_RECOMMENDATIONS = 64;
const MAX_SAVED_AT = 10_000_000_000_000;
const PRESET_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const RECOMMENDATION_ID = /^rec-[a-z0-9-]{1,80}$/u;
const WHITESPACE = /\s+/gu;

/** A named diff of the editor. `share` is only the fields that differ from defaults. */
export interface StudioPreset {
  id: string;
  name: string;
  recommendations: readonly string[];
  savedAt: number;
  share: StudioShare;
}

export type PresetDraftResult =
  | { preset: StudioPreset; status: 'ok' }
  | { status: 'empty' | 'invalid-name' | 'too-big' };

function stripControls(value: string): string {
  const kept: string[] = [];
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 32 && code !== 127) {
      kept.push(char);
    }
  }
  return kept.join('');
}

export function normalizePresetName(name: string): string | null {
  const cleaned = stripControls(name).trim().replace(WHITESPACE, ' ');
  if (!cleaned) {
    return null;
  }
  return cleaned.slice(0, MAX_PRESET_NAME);
}

export function createStudioPreset(input: {
  id: string;
  name: string;
  savedAt: number;
  selection: StudioSelection;
  snapshot: StudioSnapshot;
}): PresetDraftResult {
  const name = normalizePresetName(input.name);
  if (!name) {
    return { status: 'invalid-name' };
  }

  if (!Object.values(input.selection).some(Boolean)) {
    return { status: 'empty' };
  }

  if (
    !(
      Number.isInteger(input.savedAt) &&
      input.savedAt > 0 &&
      input.savedAt < MAX_SAVED_AT
    )
  ) {
    return { status: 'empty' };
  }

  const wire = pickStudioShare(input.snapshot, input.selection);
  if (!wire) {
    return { status: 'too-big' };
  }

  const share = parseStudioShare(wire);
  if (!share) {
    return { status: 'empty' };
  }

  return {
    preset: {
      id: input.id,
      name,
      recommendations: recommendationIds(
        input.snapshot.config.enabledRecommendations
      ),
      savedAt: input.savedAt,
      share,
    },
    status: 'ok',
  };
}

export function parseStoredPresets(value: unknown): StudioPreset[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const presets: StudioPreset[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const preset = parsePreset(item);
    if (!preset || seen.has(preset.id)) {
      continue;
    }
    seen.add(preset.id);
    presets.push(preset);
    if (presets.length >= MAX_PRESETS) {
      break;
    }
  }

  return presets;
}

export function serializeStudioPreset(preset: StudioPreset): {
  id: string;
  name: string;
  recommendations: readonly string[];
  savedAt: number;
  share: unknown;
} | null {
  const wire = pickStudioShare(
    snapshotFromShare(preset.share, preset.recommendations),
    selectionWith(slicesInShare(preset.share), true)
  );
  if (!wire) {
    return null;
  }

  return {
    id: preset.id,
    name: preset.name,
    recommendations: preset.recommendations,
    savedAt: preset.savedAt,
    share: wire,
  };
}

function snapshotFromShare(
  share: StudioShare,
  recommendations: readonly string[]
): StudioSnapshot {
  return {
    binds: share.binds ?? [],
    config: {
      ...DEFAULT_CONFIG,
      ...share.config,
      enabledRecommendations: [...recommendations],
    },
    crosshair: share.crosshair ?? DEFAULT_CROSSHAIR,
  };
}

function recommendationIds(value: readonly string[]): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const id of value) {
    if (!(RECOMMENDATION_ID.test(id) && !seen.has(id))) {
      continue;
    }
    seen.add(id);
    ids.push(id);
    if (ids.length >= MAX_RECOMMENDATIONS) {
      break;
    }
  }
  return ids;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parsePreset(value: unknown): StudioPreset | null {
  if (!isRecord(value)) {
    return null;
  }

  if (typeof value.id !== 'string' || !PRESET_ID.test(value.id)) {
    return null;
  }

  if (typeof value.name !== 'string') {
    return null;
  }

  const name = normalizePresetName(value.name);
  if (!name) {
    return null;
  }

  if (
    typeof value.savedAt !== 'number' ||
    !Number.isInteger(value.savedAt) ||
    value.savedAt <= 0 ||
    value.savedAt >= MAX_SAVED_AT
  ) {
    return null;
  }

  const share = parseStudioShare(value.share);
  if (!share) {
    return null;
  }

  const recommendations = Array.isArray(value.recommendations)
    ? recommendationIds(
        value.recommendations.filter(
          (id): id is string => typeof id === 'string'
        )
      )
    : [];

  return { id: value.id, name, recommendations, savedAt: value.savedAt, share };
}
