import { SaveWizSceneInput, WizRepository } from '@/db/repositories/WizRepository';
import { WizDevice, WizGroup, WizSceneTarget } from '@/integrations/wiz/types';

type SceneTargetIdentity = Pick<WizSceneTarget, 'targetType' | 'targetId'>;

const presets = [
  { id: 'default-scene-bright', name: 'Bright', brightness: 100, colorTemperature: 5000 },
  { id: 'default-scene-relax', name: 'Relax', brightness: 35, colorTemperature: 2700 },
  { id: 'default-scene-focus', name: 'Focus', brightness: 85, colorTemperature: 5000 },
  { id: 'default-scene-movie', name: 'Movie', brightness: 20, colorTemperature: 2700 },
  { id: 'default-scene-evening', name: 'Evening', brightness: 45, colorTemperature: 2700 },
  { id: 'default-scene-night', name: 'Night', brightness: 10, colorTemperature: 2700 },
] as const;

export function getPrimarySceneTarget(
  groups: WizGroup[],
  devices: WizDevice[],
): SceneTargetIdentity | null {
  const group = groups.find((item) => item.isFavorite) ?? groups[0];
  if (group !== undefined) return { targetType: 'group', targetId: group.id };
  const device = devices[0];
  return device === undefined ? null : { targetType: 'device', targetId: device.id };
}

export function buildDefaultWizScenes(target: SceneTargetIdentity): SaveWizSceneInput[] {
  return presets.map((preset) => ({
    id: preset.id,
    name: preset.name,
    kind: 'custom',
    nativeSceneId: null,
    targets: [
      {
        id: `${preset.id}-target`,
        ...target,
        state: {
          isOn: true,
          brightness: preset.brightness,
          colorTemperature: preset.colorTemperature,
        },
      },
    ],
  }));
}

export async function ensureDefaultWizScenes(repository: WizRepository): Promise<void> {
  const [scenes, groups, devices] = await Promise.all([
    repository.listScenes(),
    repository.listGroups(),
    repository.listDevices(),
  ]);
  const target = getPrimarySceneTarget(groups, devices);
  if (target === null) return;
  const existingIds = new Set(scenes.map((scene) => scene.id));
  for (const scene of buildDefaultWizScenes(target)) {
    if (!existingIds.has(scene.id)) await repository.saveScene(scene);
  }
}
