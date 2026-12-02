import { describe, expect, test } from 'bun:test';

import { composeAutoexec } from '@workspace/cs2/autoexec/compose/compose-autoexec';
import { DEFAULT_CONFIG } from '@workspace/cs2/config/model/default-config';
import { DEFAULT_CROSSHAIR } from '@workspace/cs2/crosshair/model/default-crosshair';
import {
  applyStudioShare,
  parseStoredBinds,
  parseStoredConfig,
  parseStoredCrosshair,
  parseStudioShare,
  pickStudioShare,
  type StudioSnapshot,
} from './studio-share';
import { decodeStudioShare, encodeStudioShare } from './studio-share-codec';
import { emptySelection } from './studio-slices';

const snapshot: StudioSnapshot = {
  binds: [{ command: 'slot1', id: 'b1', key: '1', label: 'Primary' }],
  config: {
    ...DEFAULT_CONFIG,
    mouse: { ...DEFAULT_CONFIG.mouse, sensitivity: 1.1 },
  },
  crosshair: { ...DEFAULT_CROSSHAIR, gap: 2 },
};

describe('studio share', () => {
  test('roundtrip keeps selected slices and fills defaults', async () => {
    const selection = emptySelection(false);
    selection.crosshair = true;
    selection.mouse = true;
    selection.binds = true;

    const wire = pickStudioShare(snapshot, selection);
    expect(wire).not.toBeNull();
    const token = await encodeStudioShare(wire);
    expect(token).toBeString();

    const share = token ? await decodeStudioShare(token) : null;
    expect(share?.crosshair?.gap).toBe(2);
    expect(share?.crosshair?.length).toBe(DEFAULT_CROSSHAIR.length);
    expect(share?.config.mouse?.sensitivity).toBe(1.1);
    expect(share?.config.mouse?.zoomSensitivityRatio).toBe(
      DEFAULT_CONFIG.mouse.zoomSensitivityRatio
    );
    expect(share?.config.viewmodel).toBeUndefined();
    expect(share?.binds?.[0]?.command).toBe('slot1');
  });

  test('apply replaces only the selected section', () => {
    const share = parseStudioShare({
      c: { mouse: { sensitivity: 0.8 } },
      v: 1,
      x: { gap: 1 },
    });
    expect(share).not.toBeNull();
    if (!share) {
      return;
    }

    const selection = emptySelection(false);
    selection.mouse = true;
    const next = applyStudioShare(snapshot, share, selection);
    expect(next.config.mouse.sensitivity).toBe(0.8);
    expect(next.config.mouse.zoomSensitivityRatio).toBe(
      DEFAULT_CONFIG.mouse.zoomSensitivityRatio
    );
    expect(next.crosshair.gap).toBe(snapshot.crosshair.gap);
    expect(next.binds).toBe(snapshot.binds);
  });

  test('replace resets fields the diff left at default', () => {
    const share = parseStudioShare({
      c: { mouse: { sensitivity: 0.8 } },
      v: 1,
    });
    expect(share).not.toBeNull();
    if (!share) {
      return;
    }

    const current: StudioSnapshot = {
      ...snapshot,
      config: {
        ...snapshot.config,
        mouse: { sensitivity: 2, zoomSensitivityRatio: 0.7 },
      },
    };
    const selection = emptySelection(false);
    selection.mouse = true;
    const next = applyStudioShare(current, share, selection, 'replace');
    expect(next.config.mouse.sensitivity).toBe(0.8);
    expect(next.config.mouse.zoomSensitivityRatio).toBe(
      DEFAULT_CONFIG.mouse.zoomSensitivityRatio
    );
  });

  test('mix writes only non-default fields and merges binds by key', () => {
    const share = parseStudioShare({
      b: [
        { command: 'slot2', id: 'n', key: '2' },
        { command: 'slot8', id: 'c', key: 'c' },
      ],
      c: { mouse: { sensitivity: 0.8 } },
      v: 1,
      x: { gap: 1 },
    });
    expect(share).not.toBeNull();
    if (!share) {
      return;
    }

    const current: StudioSnapshot = {
      ...snapshot,
      binds: [
        { command: 'slot1', id: 'a', key: '1' },
        { command: 'old', id: 'c0', key: 'c' },
      ],
      config: {
        ...snapshot.config,
        mouse: { sensitivity: 2, zoomSensitivityRatio: 0.7 },
      },
      crosshair: { ...snapshot.crosshair, gap: 4, length: 3 },
    };
    const selection = emptySelection(true);
    const mixed = applyStudioShare(current, share, selection, 'mix');
    expect(mixed.config.mouse.sensitivity).toBe(0.8);
    expect(mixed.config.mouse.zoomSensitivityRatio).toBe(0.7);
    expect(mixed.config.viewmodel).toBe(current.config.viewmodel);
    expect(mixed.crosshair.gap).toBe(1);
    expect(mixed.crosshair.length).toBe(3);
    expect(mixed.binds.map((bind) => [bind.key, bind.command])).toEqual([
      ['1', 'slot1'],
      ['c', 'slot8'],
      ['2', 'slot2'],
    ]);
  });

  test('mix keeps the current bind list when the preset adds nothing new', () => {
    const share = parseStudioShare({
      b: [{ command: 'slot1', id: 'other', key: '1', label: 'Primary' }],
      v: 1,
    });
    expect(share).not.toBeNull();
    if (!share) {
      return;
    }

    const selection = emptySelection(false);
    selection.binds = true;
    const mixed = applyStudioShare(snapshot, share, selection, 'mix');
    expect(mixed.binds).toBe(snapshot.binds);
  });

  test('mix drops the oldest untouched binds once the list is full', () => {
    const currentBinds = Array.from({ length: 128 }, (_, index) => ({
      command: 'slot1',
      id: `b${index}`,
      key: `k${index}`,
    }));
    const share = parseStudioShare({
      b: [{ command: 'slot2', id: 'extra', key: 'extra' }],
      v: 1,
    });
    expect(share).not.toBeNull();
    if (!share) {
      return;
    }

    const selection = emptySelection(false);
    selection.binds = true;
    const mixed = applyStudioShare(
      { ...snapshot, binds: currentBinds },
      share,
      selection,
      'mix'
    );
    expect(mixed.binds).toHaveLength(128);
    expect(mixed.binds.at(-1)?.key).toBe('extra');
    expect(mixed.binds.some((bind) => bind.key === 'k127')).toBe(false);
    expect(mixed.binds.some((bind) => bind.key === 'k0')).toBe(true);
  });

  test('cfg includes only the selected config section', () => {
    const selection = emptySelection(false);
    selection.mouse = true;
    const cfg = composeAutoexec(snapshot, { banner: false, slices: selection });
    expect(cfg).toContain('sensitivity 1.1');
    expect(cfg).toContain('// mouse');
    expect(cfg).not.toContain('// viewmodel');
    expect(cfg).not.toContain('// ===== crosshair =====');
  });

  test('quotes are stripped from shared bind commands', () => {
    const selection = emptySelection(false);
    selection.binds = true;
    const wire = pickStudioShare(
      {
        ...snapshot,
        binds: [{ command: 'say "gg"', id: 'b', key: 'y' }],
      },
      selection
    );
    const share = parseStudioShare(wire);
    expect(share?.binds?.[0]?.command).toBe('say gg');
  });

  test('a broken token does not decode', async () => {
    expect(await decodeStudioShare('not-a-real-token')).toBeNull();
    expect(parseStudioShare({ v: 2 })).toBeNull();
  });

  test('stored slices fill defaults and drop bad rows', () => {
    expect(parseStoredCrosshair({ gap: 3 })?.gap).toBe(3);
    expect(parseStoredCrosshair({ gap: 3 })?.length).toBe(
      DEFAULT_CROSSHAIR.length
    );
    expect(parseStoredCrosshair({ gap: 'nope' })).toBeNull();
    expect(
      parseStoredConfig({ mouse: { sensitivity: 1.495 } })?.mouse.sensitivity
    ).toBe(1.495);
    expect(
      parseStoredConfig({ mouse: { sensitivity: 1.495 } })?.viewmodel.fov
    ).toBe(DEFAULT_CONFIG.viewmodel.fov);
    expect(parseStoredConfig({ mouse: { sensitivity: 'fast' } })).toBeNull();
    expect(
      parseStoredConfig({ enabledRecommendations: ['rec-vm-wide', 'nope', 1] })
        ?.enabledRecommendations
    ).toEqual(['rec-vm-wide']);
    expect(
      parseStoredBinds([
        { command: 'slot1', id: 'a', key: '1' },
        { command: '', key: '2' },
        { command: '+jump', key: 'space' },
      ])?.map((bind) => bind.key)
    ).toEqual(['1', 'space']);
  });
});
