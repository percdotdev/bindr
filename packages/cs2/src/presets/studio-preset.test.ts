import { describe, expect, test } from 'bun:test';

import { DEFAULT_CONFIG } from '@workspace/cs2/config/model/default-config';
import { DEFAULT_CROSSHAIR } from '@workspace/cs2/crosshair/model/default-crosshair';
import {
  applyStudioShare,
  type StudioSnapshot,
} from '@workspace/cs2/share/studio-share';
import { emptySelection } from '@workspace/cs2/share/studio-slices';

import {
  createStudioPreset,
  parseStoredPresets,
  serializeStudioPreset,
} from './studio-preset';

const PRESET_ID = '11111111-1111-4111-8111-111111111111';

const snapshot: StudioSnapshot = {
  binds: [{ command: 'slot8', id: 'flash', key: 'f', label: 'Flash' }],
  config: {
    ...DEFAULT_CONFIG,
    enabledRecommendations: ['rec-vm-wide', 'nope'],
    mouse: { ...DEFAULT_CONFIG.mouse, sensitivity: 1.1 },
  },
  crosshair: { ...DEFAULT_CROSSHAIR, gap: 2 },
};

describe('studio presets', () => {
  test('saves a diff and round-trips it', () => {
    const selection = emptySelection(false);
    selection.crosshair = true;
    selection.mouse = true;
    selection.binds = true;

    const created = createStudioPreset({
      id: PRESET_ID,
      name: '  rifle   one  ',
      savedAt: 1_700_000_000_000,
      selection,
      snapshot,
    });
    expect(created.status).toBe('ok');
    if (created.status !== 'ok') {
      return;
    }

    expect(created.preset.name).toBe('rifle one');
    expect(created.preset.recommendations).toEqual(['rec-vm-wide']);
    expect(created.preset.share.config.viewmodel).toBeUndefined();
    expect(created.preset.share.config.mouse?.sensitivity).toBe(1.1);

    const stored = serializeStudioPreset(created.preset);
    const parsed = parseStoredPresets([stored, stored, { name: 'broken' }]);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.share.crosshair?.gap).toBe(2);
    expect(parsed[0]?.share.binds?.[0]?.command).toBe('slot8');
    expect(parsed[0]?.recommendations).toEqual(['rec-vm-wide']);
  });

  test('an all-default section stays in the preset so replace can reset it', () => {
    const selection = emptySelection(false);
    selection.mouse = true;
    const created = createStudioPreset({
      id: PRESET_ID,
      name: 'stock mouse',
      savedAt: 1_700_000_000_000,
      selection,
      snapshot: {
        ...snapshot,
        config: {
          ...snapshot.config,
          mouse: { ...DEFAULT_CONFIG.mouse },
        },
      },
    });
    expect(created.status).toBe('ok');
    if (created.status !== 'ok') {
      return;
    }

    const [preset] = parseStoredPresets([
      serializeStudioPreset(created.preset),
    ]);
    expect(preset?.share.config.mouse?.sensitivity).toBe(
      DEFAULT_CONFIG.mouse.sensitivity
    );

    const replaced = applyStudioShare(
      snapshot,
      preset?.share ?? created.preset.share,
      selection,
      'replace'
    );
    expect(replaced.config.mouse.sensitivity).toBe(
      DEFAULT_CONFIG.mouse.sensitivity
    );

    const mixed = applyStudioShare(
      snapshot,
      preset?.share ?? created.preset.share,
      selection,
      'mix'
    );
    expect(mixed.config.mouse.sensitivity).toBe(1.1);
    expect(mixed.config).toBe(snapshot.config);
  });

  test('rejects a blank name and a selection with nothing checked', () => {
    expect(
      createStudioPreset({
        id: PRESET_ID,
        name: '   ',
        savedAt: 1,
        selection: emptySelection(true),
        snapshot,
      }).status
    ).toBe('invalid-name');

    expect(
      createStudioPreset({
        id: PRESET_ID,
        name: 'rifle',
        savedAt: 1,
        selection: emptySelection(false),
        snapshot,
      }).status
    ).toBe('empty');
  });
});
