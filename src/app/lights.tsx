import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { WizRepository } from '@/db/repositories/WizRepository';
import { nativeUdpTransport } from '@/integrations/wiz/UdpTransport';
import { WizClient } from '@/integrations/wiz/WizClient';
import {
  WizDevice,
  WizGroup,
  WizScene,
  WizStateUpdate,
} from '@/integrations/wiz/types';
import { WizService } from '@/services/WizService';
import { useTheme } from '@/theme/ThemeContext';
import { createEntityId } from '@/utils/createEntityId';

const REFRESH_INTERVAL_MS = 30_000;
const COLOR_PRESETS = [
  { label: 'Warm', red: 255, green: 147, blue: 41 },
  { label: 'Cool', red: 180, green: 220, blue: 255 },
  { label: 'Red', red: 255, green: 40, blue: 40 },
  { label: 'Green', red: 40, green: 220, blue: 90 },
  { label: 'Blue', red: 40, green: 110, blue: 255 },
] as const;

export default function LightsScreen() {
  const database = useDatabase();
  const { theme } = useTheme();
  const repository = useMemo(() => new WizRepository(database), [database]);
  const service = useMemo(
    () =>
      new WizService(
        repository,
        new WizClient(nativeUdpTransport),
        new DiagnosticEventRepository(database),
      ),
    [database, repository],
  );
  const [devices, setDevices] = useState<WizDevice[]>([]);
  const [groups, setGroups] = useState<WizGroup[]>([]);
  const [scenes, setScenes] = useState<WizScene[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [ipAddress, setIpAddress] = useState('');
  const [groupName, setGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupDeviceIds, setGroupDeviceIds] = useState<Set<string>>(new Set());
  const [sceneName, setSceneName] = useState('');
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [sceneTargetIds, setSceneTargetIds] = useState<Set<string>>(new Set());
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [loadedDevices, loadedGroups, loadedScenes] = await Promise.all([
      repository.listDevices(),
      repository.listGroups(),
      repository.listScenes(),
    ]);
    setDevices(loadedDevices);
    setGroups(loadedGroups);
    setScenes(loadedScenes);
    setSelectedDeviceId((current) => current ?? loadedDevices[0]?.id ?? null);
  }, [repository]);

  useEffect(() => {
    const initialLoad = setTimeout(() => void loadData(), 0);
    return () => clearTimeout(initialLoad);
  }, [loadData]);

  useEffect(() => {
    const timer = setInterval(() => {
      void repository.listDevices().then(async (currentDevices) => {
        await service.refreshAllDevices(currentDevices);
        await loadData();
      });
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [loadData, repository, service]);

  const selectedDevice =
    devices.find((device) => device.id === selectedDeviceId) ?? null;

  async function runOperation(
    operation: () => Promise<void>,
    successMessage?: string,
  ) {
    setIsBusy(true);
    setMessage(null);
    try {
      await operation();
      await loadData();
      if (successMessage !== undefined) setMessage(successMessage);
    } catch (error: unknown) {
      setMessage(
        error instanceof Error ? error.message : 'The operation failed',
      );
    } finally {
      setIsBusy(false);
    }
  }

  function toggleSelection(
    current: Set<string>,
    id: string,
    update: (next: Set<string>) => void,
  ) {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    update(next);
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.screen}
    >
      <View style={styles.headingRow}>
        <View>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Lights
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            WiZ bulbs, groups, and scenes
          </Text>
        </View>
        {isBusy && <ActivityIndicator color={theme.accent} />}
      </View>
      {message !== null && (
        <Text
          style={[
            styles.message,
            {
              color: message.includes('failed')
                ? theme.error
                : theme.textSecondary,
            },
          ]}
        >
          {message}
        </Text>
      )}

      <View style={styles.columns}>
        <View style={styles.leftColumn}>
          <Panel title="Add bulb">
            <TextInput
              accessibilityLabel="Bulb name"
              placeholder="Name"
              placeholderTextColor={theme.textSecondary}
              value={name}
              onChangeText={setName}
              style={[styles.input, themedBorder(theme)]}
            />
            <TextInput
              accessibilityLabel="Bulb IP address"
              autoCapitalize="none"
              keyboardType="url"
              placeholder="192.168.1.100"
              placeholderTextColor={theme.textSecondary}
              value={ipAddress}
              onChangeText={setIpAddress}
              style={[styles.input, themedBorder(theme)]}
            />
            <View style={styles.buttonRow}>
              <ActionButton
                label="Test"
                onPress={() =>
                  runOperation(async () => {
                    await service.testConnection(ipAddress);
                  }, 'Bulb responded successfully')
                }
              />
              <ActionButton
                primary
                label="Add device"
                onPress={() =>
                  runOperation(async () => {
                    const device = await service.addDevice(name, ipAddress);
                    setName('');
                    setIpAddress('');
                    setSelectedDeviceId(device.id);
                  }, 'Bulb saved')
                }
              />
              {selectedDevice !== null && (
                <ActionButton
                  label="Save selected"
                  onPress={() =>
                    runOperation(async () => {
                      await service.updateDevice(
                        selectedDevice,
                        name,
                        ipAddress,
                      );
                      setName('');
                      setIpAddress('');
                    }, 'Bulb updated')
                  }
                />
              )}
            </View>
          </Panel>

          <Panel
            title={`Devices (${devices.length})`}
            actionLabel="Refresh"
            onAction={() =>
              runOperation(async () => {
                await service.refreshAllDevices(devices);
              })
            }
          >
            {devices.length === 0 && (
              <MutedText>
                No bulbs configured. Add one by its reserved LAN IP.
              </MutedText>
            )}
            {devices.map((device) => (
              <Pressable
                key={device.id}
                onPress={() => {
                  setSelectedDeviceId(device.id);
                  setName(device.name);
                  setIpAddress(device.ipAddress);
                }}
                style={[
                  styles.listRow,
                  { borderColor: theme.border },
                  selectedDeviceId === device.id && {
                    backgroundColor: theme.accentMuted,
                  },
                ]}
              >
                <View style={styles.rowGrow}>
                  <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                    {device.name}
                  </Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {device.ipAddress} ·{' '}
                    {device.lastError === null
                      ? device.lastSeenAt === null
                        ? 'Not checked'
                        : 'Reachable'
                      : 'Unavailable'}
                  </Text>
                </View>
                <Switch
                  value={device.state?.isOn ?? false}
                  disabled={isBusy}
                  onValueChange={(isOn) =>
                    runOperation(async () => {
                      await service.setDeviceState(device, { isOn });
                    })
                  }
                />
              </Pressable>
            ))}
          </Panel>

          <Panel title="Groups">
            <TextInput
              placeholder="Group name"
              placeholderTextColor={theme.textSecondary}
              value={groupName}
              onChangeText={setGroupName}
              style={[styles.input, themedBorder(theme)]}
            />
            <SelectionList
              devices={devices}
              selectedIds={groupDeviceIds}
              onToggle={(id) =>
                toggleSelection(groupDeviceIds, id, setGroupDeviceIds)
              }
            />
            <ActionButton
              primary
              label={editingGroupId === null ? 'Create group' : 'Save group'}
              onPress={() =>
                runOperation(async () => {
                  if (!groupName.trim())
                    throw new Error('Group name is required');
                  await repository.saveGroup({
                    id: editingGroupId ?? createEntityId('group'),
                    name: groupName,
                    isFavorite: false,
                    sortOrder: groups.length,
                    deviceIds: [...groupDeviceIds],
                  });
                  setGroupName('');
                  setGroupDeviceIds(new Set());
                  setEditingGroupId(null);
                }, 'Group created')
              }
            />
            {groups.map((group) => (
              <View
                key={group.id}
                style={[styles.listRow, { borderColor: theme.border }]}
              >
                <View style={styles.rowGrow}>
                  <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                    {group.name}
                  </Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {group.deviceIds.length} devices{' '}
                    {group.isFavorite ? '· Overview favorite' : ''}
                  </Text>
                </View>
                <ActionButton
                  label="Edit"
                  onPress={() => {
                    setEditingGroupId(group.id);
                    setGroupName(group.name);
                    setGroupDeviceIds(new Set(group.deviceIds));
                  }}
                />
                <ActionButton
                  label={group.isFavorite ? 'Unfavorite' : 'Favorite'}
                  onPress={() =>
                    runOperation(async () =>
                      repository.saveGroup({
                        ...group,
                        isFavorite: !group.isFavorite,
                      }),
                    )
                  }
                />
                <ActionButton
                  label="On"
                  onPress={() =>
                    runOperation(async () => {
                      const result = await service.setGroupState(group, {
                        isOn: true,
                      });
                      if (result.isPartialFailure)
                        throw new Error('Group command partially failed');
                    })
                  }
                />
                <ActionButton
                  destructive
                  label="Delete"
                  onPress={() =>
                    runOperation(async () => repository.deleteGroup(group.id))
                  }
                />
              </View>
            ))}
          </Panel>
        </View>

        <View style={styles.rightColumn}>
          <Panel title={selectedDevice?.name ?? 'Device controls'}>
            {selectedDevice === null ? (
              <MutedText>Select a configured bulb.</MutedText>
            ) : (
              <>
                <Text style={{ color: theme.textSecondary }}>
                  {selectedDevice.ipAddress} ·{' '}
                  {selectedDevice.state?.brightness ?? '—'}% ·{' '}
                  {selectedDevice.state?.colorTemperature ?? '—'} K
                </Text>
                <ControlRow label="Power">
                  <ActionButton
                    primary
                    label={selectedDevice.state?.isOn ? 'Turn off' : 'Turn on'}
                    onPress={() =>
                      runOperation(async () => {
                        await service.setDeviceState(selectedDevice, {
                          isOn: !selectedDevice.state?.isOn,
                        });
                      })
                    }
                  />
                </ControlRow>
                <ControlRow label="Brightness">
                  <ActionButton
                    label="25%"
                    onPress={() =>
                      setSelected(selectedDevice, { brightness: 25 })
                    }
                  />
                  <ActionButton
                    label="50%"
                    onPress={() =>
                      setSelected(selectedDevice, { brightness: 50 })
                    }
                  />
                  <ActionButton
                    label="100%"
                    onPress={() =>
                      setSelected(selectedDevice, { brightness: 100 })
                    }
                  />
                </ControlRow>
                <ControlRow label="Color temperature">
                  <ActionButton
                    label="2700 K"
                    onPress={() =>
                      setSelected(selectedDevice, { colorTemperature: 2700 })
                    }
                  />
                  <ActionButton
                    label="4000 K"
                    onPress={() =>
                      setSelected(selectedDevice, { colorTemperature: 4000 })
                    }
                  />
                  <ActionButton
                    label="6500 K"
                    onPress={() =>
                      setSelected(selectedDevice, { colorTemperature: 6500 })
                    }
                  />
                </ControlRow>
                <ControlRow label="Color">
                  {COLOR_PRESETS.map((color) => (
                    <Pressable
                      accessibilityLabel={color.label}
                      key={color.label}
                      onPress={() => setSelected(selectedDevice, { color })}
                      style={[
                        styles.colorButton,
                        {
                          backgroundColor: `rgb(${color.red},${color.green},${color.blue})`,
                        },
                      ]}
                    />
                  ))}
                </ControlRow>
                <View style={styles.buttonRow}>
                  <ActionButton
                    label={
                      selectedDevice.isFavorite ? 'Remove favorite' : 'Favorite'
                    }
                    onPress={() =>
                      runOperation(async () =>
                        repository.setDeviceFavorite(
                          selectedDevice.id,
                          !selectedDevice.isFavorite,
                        ),
                      )
                    }
                  />
                  <ActionButton
                    destructive
                    label="Delete"
                    onPress={() =>
                      Alert.alert(
                        'Delete bulb?',
                        'Scene references must be removed first.',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: () =>
                              void runOperation(async () => {
                                await repository.deleteDevice(
                                  selectedDevice.id,
                                );
                                setSelectedDeviceId(null);
                              }),
                          },
                        ],
                      )
                    }
                  />
                </View>
              </>
            )}
          </Panel>

          <Panel title="Custom scenes">
            <TextInput
              placeholder="Scene name"
              placeholderTextColor={theme.textSecondary}
              value={sceneName}
              onChangeText={setSceneName}
              style={[styles.input, themedBorder(theme)]}
            />
            <MutedText>
              Targets turn on at 70%. Select any bulbs and groups.
            </MutedText>
            {[
              ...devices.map((device) => ({
                id: `device:${device.id}`,
                label: device.name,
              })),
              ...groups.map((group) => ({
                id: `group:${group.id}`,
                label: `${group.name} (group)`,
              })),
            ].map((target) => (
              <Pressable
                key={target.id}
                onPress={() =>
                  toggleSelection(sceneTargetIds, target.id, setSceneTargetIds)
                }
                style={styles.selectionRow}
              >
                <Text style={{ color: theme.textPrimary }}>
                  {sceneTargetIds.has(target.id) ? '☑' : '☐'} {target.label}
                </Text>
              </Pressable>
            ))}
            <ActionButton
              primary
              label={editingSceneId === null ? 'Create scene' : 'Save scene'}
              onPress={() =>
                runOperation(async () => {
                  if (!sceneName.trim())
                    throw new Error('Scene name is required');
                  if (sceneTargetIds.size === 0)
                    throw new Error('Select at least one scene target');
                  await repository.saveScene({
                    id: editingSceneId ?? createEntityId('scene'),
                    name: sceneName,
                    kind: 'custom',
                    nativeSceneId: null,
                    targets: [...sceneTargetIds].map((encoded) => {
                      const [type, id] = encoded.split(':');
                      if (!id || (type !== 'device' && type !== 'group'))
                        throw new Error('Invalid scene target');
                      return {
                        id: createEntityId('target'),
                        targetType: type,
                        targetId: id,
                        state: { isOn: true, brightness: 70 },
                      };
                    }),
                  });
                  setSceneName('');
                  setSceneTargetIds(new Set());
                  setEditingSceneId(null);
                }, 'Scene created')
              }
            />
            {scenes.map((scene) => (
              <View
                key={scene.id}
                style={[styles.listRow, { borderColor: theme.border }]}
              >
                <View style={styles.rowGrow}>
                  <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                    {scene.name}
                  </Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {scene.targets.length} targets
                  </Text>
                </View>
                <ActionButton
                  label="Activate"
                  onPress={() =>
                    runOperation(async () => {
                      const result = await service.activateScene(scene);
                      if (result.isPartialFailure)
                        throw new Error('Scene partially failed');
                    })
                  }
                />
                <ActionButton
                  label="Edit"
                  onPress={() => {
                    setEditingSceneId(scene.id);
                    setSceneName(scene.name);
                    setSceneTargetIds(
                      new Set(
                        scene.targets.map(
                          (target) => `${target.targetType}:${target.targetId}`,
                        ),
                      ),
                    );
                  }}
                />
                <ActionButton
                  destructive
                  label="Delete"
                  onPress={() =>
                    runOperation(async () => repository.deleteScene(scene.id))
                  }
                />
              </View>
            ))}
          </Panel>
        </View>
      </View>
    </ScrollView>
  );

  function setSelected(device: WizDevice, update: WizStateUpdate) {
    void runOperation(async () => {
      await service.setDeviceState(device, update);
    });
  }
}

function Panel({
  title,
  actionLabel,
  onAction,
  children,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: theme.panel, borderColor: theme.border },
      ]}
    >
      <View style={styles.panelHeader}>
        <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>
          {title}
        </Text>
        {actionLabel && onAction && (
          <ActionButton label={actionLabel} onPress={onAction} />
        )}
      </View>
      {children}
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  primary = false,
  destructive = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  destructive?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          borderColor: destructive ? theme.error : theme.border,
          backgroundColor: primary ? theme.accent : theme.panelMuted,
        },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text
        style={{
          color: destructive
            ? theme.error
            : primary
              ? '#ffffff'
              : theme.textPrimary,
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function SelectionList({
  devices,
  selectedIds,
  onToggle,
}: {
  devices: WizDevice[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
}) {
  const { theme } = useTheme();
  return (
    <View>
      {devices.map((device) => (
        <Pressable
          key={device.id}
          onPress={() => onToggle(device.id)}
          style={styles.selectionRow}
        >
          <Text style={{ color: theme.textPrimary }}>
            {selectedIds.has(device.id) ? '☑' : '☐'} {device.name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function ControlRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.controlRow}>
      <Text style={[styles.controlLabel, { color: theme.textPrimary }]}>
        {label}
      </Text>
      <View style={styles.buttonRow}>{children}</View>
    </View>
  );
}

function MutedText({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <Text style={{ color: theme.textSecondary, marginVertical: 8 }}>
      {children}
    </Text>
  );
}
function themedBorder(theme: ReturnType<typeof useTheme>['theme']) {
  return {
    borderColor: theme.border,
    color: theme.textPrimary,
    backgroundColor: theme.panelMuted,
  };
}

const styles = StyleSheet.create({
  screen: { padding: 24, gap: 14 },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 16, marginTop: 4 },
  message: { fontSize: 14 },
  columns: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  leftColumn: { flex: 0.9, gap: 14 },
  rightColumn: { flex: 1.1, gap: 14 },
  panel: { borderWidth: 1, borderRadius: 10, padding: 14, gap: 10 },
  panelHeader: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panelTitle: { fontSize: 19, fontWeight: '700' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  button: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listRow: {
    minHeight: 58,
    borderTopWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  rowGrow: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  selectionRow: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  controlRow: { gap: 8, marginVertical: 6 },
  controlLabel: { fontSize: 15, fontWeight: '600' },
  colorButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#ffffff55',
  },
});
