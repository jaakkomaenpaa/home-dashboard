import { buildDefaultWizScenes, getPrimarySceneTarget } from '@/services/DefaultWizScenes';

describe('default WiZ scenes', () => {
  test('builds the six named presets for one target', () => {
    const scenes = buildDefaultWizScenes({ targetType: 'group', targetId: 'living-room' });
    expect(scenes.map((scene) => scene.name)).toEqual([
      'Bright',
      'Relax',
      'Focus',
      'Movie',
      'Evening',
      'Night',
    ]);
    expect(scenes.every((scene) => scene.targets[0]?.targetId === 'living-room')).toBe(true);
  });

  test('prefers a favorite group as the preset target', () => {
    const target = getPrimarySceneTarget(
      [
        { id: 'first', isFavorite: false },
        { id: 'favorite', isFavorite: true },
      ] as never,
      [],
    );
    expect(target).toEqual({ targetType: 'group', targetId: 'favorite' });
  });
});
