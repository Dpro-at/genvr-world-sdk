import { describe, expect, it } from 'vitest';
import {
  besideDefaults,
  constrainFloating,
  defaultLayout,
  dockPanels,
  movePanel,
  normalizeLayout,
  panelShown,
  readWorkspaces,
  studioGrid,
} from './layout';

describe('Studio workspaces', () => {
  it('migrates legacy preferences only into Build and keeps independent filming defaults', () => {
    const bank = readWorkspaces(null, {
      left: 420,
      bottom: 150,
      docks: { properties: 'left' },
      worldSounds: true,
    });
    expect(bank.build.left).toBe(420);
    expect(bank.build.docks.properties).toBe('left');
    expect(bank.filming.left).toBe(280);
    expect(bank.filming.bottom).toBe(320);
    expect(bank.filming.active.bottom).toBe('timeline');
    const restored = readWorkspaces({ ...bank, filming: movePanel(bank.filming, 'timeline', 'floating') });
    expect(restored.build).toEqual(bank.build);
    expect(restored.filming.docks.timeline).toBe('floating');
  });
  it('rejects corrupt dimensions and panel IDs rather than passing them to CSS', () => {
    const layout = normalizeLayout(
      {
        mode: 'wrong',
        left: Infinity,
        right: -500,
        bottom: 'wide',
        order: ['tab', 'evil', 'tab'],
        hidden: ['evil', 'output', 'output'],
        docks: { tab: 'unknown' },
        active: { left: 'evil' },
        floating: { tab: { width: NaN, height: -1 } },
      },
      'build',
    );
    expect(layout.mode).toBe('build');
    expect(layout.left).toBe(280);
    expect(layout.right).toBe(220);
    expect(layout.bottom).toBe(180);
    expect(layout.order).toEqual(['tab', 'world', 'outline', 'properties', 'assistant', 'output', 'timeline']);
    expect(layout.hidden).toEqual(['output']);
    expect(layout.docks.tab).toBe('left');
    expect(layout.floating.tab?.width).toBe(360);
    expect(layout.floating.tab?.height).toBe(160);
  });
  it('moves, restores and reorders a panel once, without mutating the previous layout', () => {
    const previous = { ...defaultLayout('build'), hidden: ['assistant'] as const };
    const next = movePanel({ ...previous, hidden: [...previous.hidden] }, 'assistant', 'left', 'outline');
    expect(dockPanels(next, 'left')).toEqual(['tab', 'world', 'assistant', 'outline']);
    expect(next.active.left).toBe('assistant');
    expect(next.hidden).toEqual([]);
    expect(previous.hidden).toEqual(['assistant']);
    expect(previous.docks.assistant).toBe('right');
    expect(
      movePanel(next, 'assistant', 'left', 'assistant').order.filter((id) => id === 'assistant'),
    ).toHaveLength(1);
  });
  it('collapses empty/hidden docks and excludes tools from the other workspace', () => {
    let layout = defaultLayout('build');
    expect(dockPanels(layout, 'bottom')).toEqual(['output']);
    layout = movePanel(layout, 'output', 'floating');
    expect(studioGrid(layout, false).gridTemplateRows).toContain('0px 0px');
    layout = { ...layout, hidden: ['tab', 'world', 'outline'] };
    expect(studioGrid(layout, false).gridTemplateColumns).toMatch(/^0px 0px/);
    expect(dockPanels(defaultLayout('filming'), 'right')).toEqual(['properties']);
    expect(studioGrid(defaultLayout('filming'), true).gridTemplateColumns).toBe(
      '0px 0px minmax(0, 1fr) 0px 0px',
    );
  });
  it("shows a host's own chat on every tab, Filming too, only when the host asks (board W1)", () => {
    const filming = defaultLayout('filming');
    expect(dockPanels(filming, 'right')).toEqual(['properties']);
    const withChat = { ...filming, chatEverywhere: true };
    expect(dockPanels(withChat, 'right')).toEqual(['properties', 'assistant']);
    expect(panelShown({ ...withChat, active: { ...withChat.active, right: 'assistant' } }, 'assistant')).toBe(true);
    expect(dockPanels({ ...defaultLayout('build'), chatEverywhere: true }, 'right')).toEqual(dockPanels(defaultLayout('build'), 'right'));
    // Never saved: a stored layout comes back without it.
    expect(normalizeLayout(JSON.parse(JSON.stringify(withChat)), 'filming').chatEverywhere).toBeUndefined();
  });
  it("drops the Assistant panel when the host's own chat sits beside the Studio", () => {
    const beside = { ...defaultLayout('build'), chatEverywhere: true, chatBeside: true, active: { ...defaultLayout('build').active, right: 'assistant' as const } };
    expect(dockPanels(beside, 'right')).not.toContain('assistant');
    expect(panelShown(beside, 'assistant')).toBe(false);
    expect(panelShown(beside, 'properties')).toBe(true);
    expect(normalizeLayout(JSON.parse(JSON.stringify(beside)), 'build').chatBeside).toBeUndefined();
    // The right edge is the host's chat: Properties starts in the left dock, the right dock is empty; ⋯ still moves it.
    const start = besideDefaults(beside);
    expect(dockPanels(start, 'right')).toEqual([]);
    expect(dockPanels(start, 'left')).toEqual(['tab', 'world', 'outline', 'properties']);
    expect(dockPanels(movePanel(start, 'properties', 'right'), 'right')).toEqual(['properties']);
  });
  it('puts World between Tools and Explorer in Build only, also in layouts saved before it (WORLD-W10)', () => {
    expect(dockPanels(defaultLayout('build'), 'left')).toEqual(['tab', 'world', 'outline']);
    expect(dockPanels(defaultLayout('filming'), 'left')).toEqual(['tab']);
    const old = normalizeLayout({ order: ['tab', 'outline', 'properties', 'assistant', 'output', 'timeline'], active: { left: 'outline' } }, 'build');
    expect(dockPanels(old, 'left')).toEqual(['tab', 'world', 'outline']);
    expect(old.active.left).toBe('outline');
    const world = { ...defaultLayout('build'), active: { ...defaultLayout('build').active, left: 'world' as const } };
    expect(panelShown(world, 'world')).toBe(true);
    expect(panelShown(world, 'world', (id) => id !== 'world')).toBe(false);
    expect(panelShown({ ...world, leftOpen: false }, 'world')).toBe(false);
    expect(panelShown(defaultLayout('build'), 'world')).toBe(false);
    expect(panelShown(movePanel(defaultLayout('build'), 'world', 'floating'), 'world')).toBe(true);
  });
  it('keeps the entire floating panel below the toolbar and inside resized viewports', () => {
    const rect = constrainFloating({ x: 1800, y: -20, width: 1700, height: 2000 }, 1100, 900);
    expect(rect).toEqual({ x: 0, y: 70, width: 1100, height: 830 });
    const small = constrainFloating({ x: NaN, y: Infinity, width: -1, height: -1 }, 1100, 900);
    expect(small).toEqual({ x: 50, y: 90, width: 240, height: 160 });
  });
});
