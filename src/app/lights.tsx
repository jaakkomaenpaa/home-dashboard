import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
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
import { WizDevice, WizGroup, WizScene, WizStateUpdate } from '@/integrations/wiz/types';
import { WizService } from '@/services/WizService';
import { useTheme } from '@/theme/ThemeContext';
import { createEntityId } from '@/utils/createEntityId';
import { useLifecyclePolling } from '@/utils/useLifecyclePolling';

const REFRESH_INTERVAL_MS = 30_000;
const COLOR_PRESETS = [
  { label: 'Warm', red: 255, green: 147, blue: 41 },
  { label: 'Cool', red: 180, green: 220, blue: 255 },
  { label: 'Red', red: 255, green: 40, blue: 40 },
  { label: 'Green', red: 40, green: 220, blue: 90 },
  { label: 'Blue', red: 40, green: 110, blue: 255 },
] as const;
const SCENE_ICONS = ['weather-sunny', 'weather-night', 'laptop', 'movie-open'] as const;
const SCENE_COLORS = ['#ffd34e', '#806cff', '#9bc9ff', '#54a5ff'] as const;
const TEMPLATE_SCENES = [
  {
    name: 'Bright',
    icon: 'weather-sunny',
    color: '#ffd34e',
    state: { isOn: true, brightness: 100, colorTemperature: 5000 },
  },
  {
    name: 'Relax',
    icon: 'weather-night',
    color: '#806cff',
    state: { isOn: true, brightness: 35, colorTemperature: 2700 },
  },
  {
    name: 'Focus',
    icon: 'laptop',
    color: '#9bc9ff',
    state: { isOn: true, brightness: 85, colorTemperature: 5000 },
  },
  {
    name: 'Movie',
    icon: 'movie-open',
    color: '#54a5ff',
    state: { isOn: true, brightness: 20, colorTemperature: 2700 },
  },
  {
    name: 'Evening',
    icon: 'weather-sunset',
    color: '#ff967a',
    state: { isOn: true, brightness: 45, colorTemperature: 2700 },
  },
  {
    name: 'Night',
    icon: 'weather-night-partly-cloudy',
    color: '#5e9dff',
    state: { isOn: true, brightness: 10, colorTemperature: 2700 },
  },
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
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [ipAddress, setIpAddress] = useState('');
  const [groupName, setGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupDeviceIds, setGroupDeviceIds] = useState<Set<string>>(new Set());
  const [groupIsFavorite, setGroupIsFavorite] = useState(false);
  const [sceneName, setSceneName] = useState('');
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [sceneBrightness, setSceneBrightness] = useState(70);
  const [sceneColorTemperature, setSceneColorTemperature] = useState(4000);
  const [sceneColor, setSceneColor] = useState<(typeof COLOR_PRESETS)[number] | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isDeviceEditorOpen, setIsDeviceEditorOpen] = useState(false);
  const [isGroupEditorOpen, setIsGroupEditorOpen] = useState(false);
  const [isSceneEditorOpen, setIsSceneEditorOpen] = useState(false);

  const loadData = useCallback(async () => {
    const [loadedDevices, loadedGroups, loadedScenes] = await Promise.all([
      repository.listDevices(),
      repository.listGroups(),
      repository.listScenes(),
    ]);
    setDevices(loadedDevices);
    setGroups(loadedGroups);
    setScenes(loadedScenes);
    setSelectedGroupId((current) => current ?? loadedGroups[0]?.id ?? null);
    if (loadedGroups.length === 0) {
      setSelectedDeviceId((current) => current ?? loadedDevices[0]?.id ?? null);
    }
  }, [repository]);

  const refreshDevices = useCallback(async (): Promise<boolean> => {
    try {
      const currentDevices = await repository.listDevices();
      await service.refreshAllDevices(currentDevices);
      await loadData();
      return true;
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : 'Unable to refresh light status');
      return false;
    }
  }, [loadData, repository, service]);
  useLifecyclePolling(refreshDevices, REFRESH_INTERVAL_MS, REFRESH_INTERVAL_MS * 8);

  const selectedDevice = devices.find((device) => device.id === selectedDeviceId) ?? null;
  const selectedGroup = groups.find((group) => group.id === selectedGroupId) ?? null;
  const selectedGroupDevices =
    selectedGroup === null
      ? selectedDevice === null
        ? []
        : [selectedDevice]
      : devices.filter((device) => selectedGroup.deviceIds.includes(device.id));
  const activeDevice = selectedGroup === null ? selectedDevice : null;
  const activeState = activeDevice?.state ?? selectedGroupDevices[0]?.state ?? null;
  const activeName = selectedGroup?.name ?? activeDevice?.name ?? 'Light controls';
  const hasActiveTarget = selectedGroup !== null || activeDevice !== null;

  async function runOperation(operation: () => Promise<void>, successMessage?: string) {
    setIsBusy(true);
    setMessage(null);
    try {
      await operation();
      await loadData();
      if (successMessage !== undefined) setMessage(successMessage);
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : 'The operation failed');
    } finally {
      setIsBusy(false);
    }
  }

  function toggleSelection(current: Set<string>, id: string, update: (next: Set<string>) => void) {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    update(next);
  }

  function selectDevice(device: WizDevice) {
    setSelectedGroupId(null);
    setSelectedDeviceId(device.id);
    setName(device.name);
    setIpAddress(device.ipAddress);
  }

  function selectGroup(group: WizGroup) {
    setSelectedDeviceId(null);
    setSelectedGroupId(group.id);
  }

  function setActive(update: WizStateUpdate) {
    void runOperation(async () => {
      if (selectedGroup !== null) {
        const result = await service.setGroupState(selectedGroup, update);
        if (result.isPartialFailure) throw new Error('Group command partially failed');
        return;
      }
      if (activeDevice !== null) await service.setDeviceState(activeDevice, update);
    });
  }

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.screen}>
      <View style={styles.headingRow}>
        <View>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Lights</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Control your WiZ lights, groups and scenes
          </Text>
        </View>
        <View style={styles.headingActions}>
          {isBusy && <ActivityIndicator color={theme.accent} />}
          <ActionButton
            primary
            icon="plus"
            label="Add device"
            onPress={() => setIsDeviceEditorOpen((current) => !current)}
          />
        </View>
      </View>
      {message !== null && (
        <Text
          style={[
            styles.message,
            {
              color: message.includes('failed') ? theme.error : theme.textSecondary,
            },
          ]}
        >
          {message}
        </Text>
      )}

      <View style={styles.columns}>
        <View style={styles.leftColumn}>
          {isDeviceEditorOpen && (
            <Panel title="Add device">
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
                      setSelectedGroupId(null);
                      setSelectedDeviceId(device.id);
                    }, 'Bulb saved')
                  }
                />
                {selectedDevice !== null && (
                  <ActionButton
                    label="Save selected"
                    onPress={() =>
                      runOperation(async () => {
                        await service.updateDevice(selectedDevice, name, ipAddress);
                        setName('');
                        setIpAddress('');
                      }, 'Bulb updated')
                    }
                  />
                )}
              </View>
            </Panel>
          )}

          <Panel
            title="All devices"
            icon="lightbulb"
            actionLabel="Refresh"
            actionIcon="refresh"
            onAction={() =>
              runOperation(async () => {
                await service.refreshAllDevices(devices);
              })
            }
          >
            {devices.length === 0 && (
              <MutedText>No bulbs configured. Add one by its reserved LAN IP.</MutedText>
            )}
            {devices.map((device) => (
              <Pressable
                key={device.id}
                onPress={() => selectDevice(device)}
                style={[
                  styles.listRow,
                  { borderColor: theme.border },
                  selectedDeviceId === device.id && {
                    backgroundColor: theme.accentMuted,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  color={device.state?.isOn ? '#ffd54f' : theme.textSecondary}
                  name={device.state?.isOn ? 'lightbulb-on' : 'lightbulb-outline'}
                  size={26}
                />
                <View style={styles.rowGrow}>
                  <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>{device.name}</Text>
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
                  trackColor={{ false: theme.border, true: theme.accent }}
                />
                <MaterialCommunityIcons
                  color={theme.textSecondary}
                  name="chevron-right"
                  size={22}
                />
              </Pressable>
            ))}
          </Panel>

          <Panel
            title="Groups"
            icon="account-group"
            actionLabel="Add group"
            actionIcon="plus"
            onAction={() => openGroupEditor()}
          >
            {groups.map((group) => (
              <Pressable
                key={group.id}
                onPress={() => selectGroup(group)}
                style={[
                  styles.listRow,
                  { borderColor: theme.border },
                  selectedGroupId === group.id && { backgroundColor: theme.accentMuted },
                ]}
              >
                <MaterialCommunityIcons color={theme.accent} name="sofa" size={27} />
                <View style={styles.rowGrow}>
                  <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>{group.name}</Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {group.deviceIds.length} {group.deviceIds.length === 1 ? 'device' : 'devices'}
                  </Text>
                </View>
                <Switch
                  value={group.deviceIds.some(
                    (id) => devices.find((device) => device.id === id)?.state?.isOn,
                  )}
                  disabled={isBusy}
                  onValueChange={(isOn) =>
                    runOperation(async () => {
                      const result = await service.setGroupState(group, { isOn });
                      if (result.isPartialFailure)
                        throw new Error('Group command partially failed');
                    })
                  }
                  trackColor={{ false: theme.border, true: theme.accent }}
                />
                <MaterialCommunityIcons
                  color={theme.textSecondary}
                  name="chevron-right"
                  size={22}
                />
              </Pressable>
            ))}
          </Panel>
        </View>

        <View style={styles.rightColumn}>
          <View style={styles.detailColumns}>
            <View style={styles.controlColumn}>
              <Panel
                icon={selectedGroup === null ? 'lightbulb-outline' : 'sofa'}
                title={activeName}
                actionLabel={
                  selectedGroup === null
                    ? undefined
                    : selectedGroup.isFavorite
                      ? 'Favorited'
                      : 'Favorite'
                }
                actionIcon={selectedGroup?.isFavorite ? 'star' : 'star-outline'}
                onAction={
                  selectedGroup === null
                    ? undefined
                    : () =>
                        runOperation(
                          async () => {
                            await repository.saveGroup({
                              ...selectedGroup,
                              isFavorite: !selectedGroup.isFavorite,
                            });
                          },
                          selectedGroup.isFavorite
                            ? 'Group removed from favorites'
                            : 'Group favorited',
                        )
                }
              >
                {!hasActiveTarget ? (
                  <MutedText>Select a group or device.</MutedText>
                ) : (
                  <>
                    <Text style={{ color: theme.textSecondary }}>
                      {selectedGroup === null
                        ? activeDevice?.ipAddress
                        : `${selectedGroupDevices.length} devices`}{' '}
                      · {activeState?.brightness ?? '—'}% · {activeState?.colorTemperature ?? '—'} K
                    </Text>
                    <View style={[styles.controlTabs, { borderColor: theme.border }]}>
                      <View style={[styles.activeTab, { borderColor: theme.accent }]}>
                        <Text style={[styles.tabText, { color: theme.textPrimary }]}>Controls</Text>
                      </View>
                      <Text style={[styles.tabText, { color: theme.textSecondary }]}>
                        Devices ({selectedGroupDevices.length})
                      </Text>
                      <Text style={[styles.tabText, { color: theme.textSecondary }]}>Scenes</Text>
                    </View>
                    <ControlRow label="Brightness">
                      <LevelControl
                        value={activeState?.brightness ?? 50}
                        suffix="%"
                        stops={[25, 50, 75, 100]}
                        onChange={(brightness) => setActive({ brightness })}
                      />
                    </ControlRow>
                    <ControlRow label="Color temperature">
                      <LevelControl
                        warm
                        value={activeState?.colorTemperature ?? 4000}
                        suffix=" K"
                        stops={[2700, 4000, 5000, 6500]}
                        onChange={(colorTemperature) => setActive({ colorTemperature })}
                      />
                    </ControlRow>
                    <ControlRow label="Color">
                      {COLOR_PRESETS.map((color) => (
                        <Pressable
                          accessibilityLabel={color.label}
                          key={color.label}
                          onPress={() => setActive({ color })}
                          style={[
                            styles.colorButton,
                            {
                              backgroundColor: `rgb(${color.red},${color.green},${color.blue})`,
                            },
                          ]}
                        />
                      ))}
                    </ControlRow>
                    <View style={[styles.quickActions, { borderColor: theme.border }]}>
                      <Text style={[styles.quickActionsTitle, { color: theme.textPrimary }]}>
                        Quick actions
                      </Text>
                      <View style={styles.quickActionRow}>
                        <ActionButton
                          icon="white-balance-sunny"
                          label="Turn on"
                          onPress={() => setActive({ isOn: true })}
                        />
                        <ActionButton
                          icon="weather-night"
                          label="Turn off"
                          onPress={() => setActive({ isOn: false })}
                        />
                        <ActionButton
                          icon="history"
                          label="Set to last state"
                          onPress={() => setActive({ isOn: true })}
                        />
                      </View>
                    </View>
                    {activeDevice !== null && (
                      <View style={styles.buttonRow}>
                        <ActionButton
                          label={activeDevice.isFavorite ? 'Remove favorite' : 'Favorite'}
                          onPress={() =>
                            runOperation(async () =>
                              repository.setDeviceFavorite(
                                activeDevice.id,
                                !activeDevice.isFavorite,
                              ),
                            )
                          }
                        />
                        <ActionButton
                          destructive
                          label="Delete"
                          onPress={() =>
                            Alert.alert('Delete bulb?', 'Scene references must be removed first.', [
                              { text: 'Cancel', style: 'cancel' },
                              {
                                text: 'Delete',
                                style: 'destructive',
                                onPress: () =>
                                  void runOperation(async () => {
                                    await repository.deleteDevice(activeDevice.id);
                                    setSelectedDeviceId(null);
                                  }),
                              },
                            ])
                          }
                        />
                      </View>
                    )}
                  </>
                )}
              </Panel>
            </View>

            <View style={styles.groupDevicesColumn}>
              <Panel
                title="Devices in this group"
                actionLabel={selectedGroup === null ? undefined : 'Edit'}
                actionIcon="pencil-outline"
                onAction={selectedGroup === null ? undefined : () => openGroupEditor(selectedGroup)}
              >
                {selectedGroupDevices.length === 0 && (
                  <MutedText>No devices in this group.</MutedText>
                )}
                {selectedGroupDevices.map((device) => (
                  <Pressable
                    key={device.id}
                    onPress={() => selectDevice(device)}
                    style={[styles.groupDeviceCard, { borderColor: theme.border }]}
                  >
                    <MaterialCommunityIcons
                      color={device.state?.isOn ? '#dcecff' : theme.textSecondary}
                      name={device.state?.isOn ? 'lightbulb-on' : 'lightbulb-outline'}
                      size={29}
                    />
                    <View style={styles.rowGrow}>
                      <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                        {device.name}
                      </Text>
                      <Text style={{ color: theme.textSecondary }}>{device.ipAddress}</Text>
                    </View>
                    <Switch
                      value={device.state?.isOn ?? false}
                      disabled={isBusy}
                      onValueChange={(isOn) =>
                        runOperation(async () => {
                          await service.setDeviceState(device, { isOn });
                        })
                      }
                      trackColor={{ false: theme.border, true: theme.accent }}
                    />
                  </Pressable>
                ))}
              </Panel>
            </View>
          </View>

          <Panel
            title="Scenes"
            icon="palette"
            actionLabel="Add scene"
            actionIcon="plus"
            onAction={() => openSceneEditor()}
          >
            <View style={styles.sceneGrid}>
              {TEMPLATE_SCENES.map((scene) => (
                <Pressable
                  key={scene.name}
                  onPress={() => setActive(scene.state)}
                  style={[
                    styles.sceneTile,
                    { backgroundColor: theme.panelMuted, borderColor: theme.border },
                  ]}
                >
                  <MaterialCommunityIcons color={scene.color} name={scene.icon} size={32} />
                  <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>{scene.name}</Text>
                </Pressable>
              ))}
              {scenes.map((scene, index) => (
                <Pressable
                  key={scene.id}
                  onPress={() =>
                    runOperation(async () => {
                      const result = await service.activateScene(scene);
                      if (result.isPartialFailure) throw new Error('Scene partially failed');
                    })
                  }
                  onLongPress={() => openSceneEditor(scene)}
                  style={[
                    styles.sceneTile,
                    { backgroundColor: theme.panelMuted, borderColor: theme.border },
                  ]}
                >
                  <MaterialCommunityIcons
                    color={SCENE_COLORS[index % SCENE_COLORS.length]}
                    name={SCENE_ICONS[index % SCENE_ICONS.length]}
                    size={32}
                  />
                  <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>{scene.name}</Text>
                  <Pressable
                    accessibilityLabel={`Edit ${scene.name}`}
                    onPress={() => openSceneEditor(scene)}
                    style={styles.sceneEditButton}
                  >
                    <MaterialCommunityIcons color={theme.textSecondary} name="pencil" size={19} />
                  </Pressable>
                </Pressable>
              ))}
            </View>
          </Panel>
        </View>
      </View>
      <Modal
        animationType="fade"
        onRequestClose={() => setIsGroupEditorOpen(false)}
        transparent
        visible={isGroupEditorOpen}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[styles.groupModal, { backgroundColor: theme.panel, borderColor: theme.border }]}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                  {editingGroupId === null ? 'Add group' : 'Edit group'}
                </Text>
                <Text style={{ color: theme.textSecondary }}>
                  Name the group and choose its devices
                </Text>
              </View>
              <Pressable onPress={() => setIsGroupEditorOpen(false)} style={styles.iconButton}>
                <MaterialCommunityIcons color={theme.textSecondary} name="close" size={24} />
              </Pressable>
            </View>
            <TextInput
              placeholder="Group name"
              placeholderTextColor={theme.textSecondary}
              value={groupName}
              onChangeText={setGroupName}
              style={[styles.input, themedBorder(theme)]}
            />
            <View style={styles.favoriteRow}>
              <View style={styles.rowGrow}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                  Overview favorite
                </Text>
                <Text style={{ color: theme.textSecondary }}>
                  Show this group on the Overview page
                </Text>
              </View>
              <Switch
                value={groupIsFavorite}
                onValueChange={setGroupIsFavorite}
                trackColor={{ false: theme.border, true: theme.accent }}
              />
            </View>
            <Text style={[styles.controlLabel, { color: theme.textPrimary }]}>Devices</Text>
            <SelectionList
              devices={devices}
              selectedIds={groupDeviceIds}
              onToggle={(id) => toggleSelection(groupDeviceIds, id, setGroupDeviceIds)}
            />
            <View style={styles.modalActions}>
              {editingGroupId !== null && (
                <ActionButton
                  destructive
                  icon="delete-outline"
                  label="Delete"
                  onPress={deleteGroup}
                />
              )}
              <View style={styles.modalActionSpacer} />
              <ActionButton label="Cancel" onPress={() => setIsGroupEditorOpen(false)} />
              <ActionButton primary label="Save group" onPress={saveGroup} />
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        animationType="fade"
        onRequestClose={() => setIsSceneEditorOpen(false)}
        transparent
        visible={isSceneEditorOpen}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[styles.sceneModal, { backgroundColor: theme.panel, borderColor: theme.border }]}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                  {editingSceneId === null ? 'Add scene' : 'Edit scene'}
                </Text>
                <Text style={{ color: theme.textSecondary }}>Applies to {activeName}</Text>
              </View>
              <Pressable onPress={() => setIsSceneEditorOpen(false)} style={styles.iconButton}>
                <MaterialCommunityIcons color={theme.textSecondary} name="close" size={24} />
              </Pressable>
            </View>
            <TextInput
              placeholder="Scene name"
              placeholderTextColor={theme.textSecondary}
              value={sceneName}
              onChangeText={setSceneName}
              style={[styles.input, themedBorder(theme)]}
            />
            <ControlRow label="Brightness">
              <LevelControl
                value={sceneBrightness}
                suffix="%"
                stops={[10, 25, 50, 75, 100]}
                onChange={setSceneBrightness}
              />
            </ControlRow>
            <ControlRow label="Color temperature">
              <LevelControl
                warm
                value={sceneColorTemperature}
                suffix=" K"
                stops={[2700, 4000, 5000, 6500]}
                onChange={(value) => {
                  setSceneColor(null);
                  setSceneColorTemperature(value);
                }}
              />
            </ControlRow>
            <ControlRow label="Color">
              {COLOR_PRESETS.map((color) => (
                <Pressable
                  accessibilityLabel={color.label}
                  key={color.label}
                  onPress={() => setSceneColor(color)}
                  style={[
                    styles.colorButton,
                    { backgroundColor: `rgb(${color.red},${color.green},${color.blue})` },
                    sceneColor?.label === color.label && styles.selectedColor,
                  ]}
                />
              ))}
            </ControlRow>
            <View style={styles.modalActions}>
              {editingSceneId !== null && (
                <ActionButton
                  destructive
                  icon="delete-outline"
                  label="Delete"
                  onPress={deleteScene}
                />
              )}
              <View style={styles.modalActionSpacer} />
              <ActionButton label="Cancel" onPress={() => setIsSceneEditorOpen(false)} />
              <ActionButton primary label="Save scene" onPress={saveScene} />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );

  function openGroupEditor(group?: WizGroup) {
    setEditingGroupId(group?.id ?? null);
    setGroupName(group?.name ?? '');
    setGroupDeviceIds(new Set(group?.deviceIds ?? []));
    setGroupIsFavorite(group?.isFavorite ?? false);
    setIsGroupEditorOpen(true);
  }

  function saveGroup() {
    void runOperation(
      async () => {
        if (!groupName.trim()) throw new Error('Group name is required');
        const id = editingGroupId ?? createEntityId('group');
        await repository.saveGroup({
          id,
          name: groupName,
          isFavorite: groupIsFavorite,
          sortOrder:
            groups.find((group) => group.id === editingGroupId)?.sortOrder ?? groups.length,
          deviceIds: [...groupDeviceIds],
        });
        setSelectedDeviceId(null);
        setSelectedGroupId(id);
        setEditingGroupId(null);
        setIsGroupEditorOpen(false);
      },
      editingGroupId === null ? 'Group created' : 'Group updated',
    );
  }

  function deleteGroup() {
    if (editingGroupId === null) return;
    Alert.alert('Delete group?', 'The devices themselves will not be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void runOperation(async () => {
            await repository.deleteGroup(editingGroupId);
            if (selectedGroupId === editingGroupId) setSelectedGroupId(null);
            setEditingGroupId(null);
            setIsGroupEditorOpen(false);
          }, 'Group deleted'),
      },
    ]);
  }

  function openSceneEditor(scene?: WizScene) {
    if (scene === undefined && !hasActiveTarget) {
      setMessage('Select a group or device before adding a scene');
      return;
    }
    const state = scene?.targets[0]?.state;
    setEditingSceneId(scene?.id ?? null);
    setSceneName(scene?.name ?? '');
    setSceneBrightness(state?.brightness ?? 70);
    setSceneColorTemperature(state?.colorTemperature ?? 4000);
    const matchingColor = COLOR_PRESETS.find(
      (preset) =>
        state?.color?.red === preset.red &&
        state.color.green === preset.green &&
        state.color.blue === preset.blue,
    );
    setSceneColor(matchingColor ?? null);
    setIsSceneEditorOpen(true);
  }

  function saveScene() {
    void runOperation(
      async () => {
        if (!sceneName.trim()) throw new Error('Scene name is required');
        const existingScene = scenes.find((scene) => scene.id === editingSceneId);
        const state: WizStateUpdate = {
          isOn: true,
          brightness: sceneBrightness,
          ...(sceneColor === null
            ? { colorTemperature: sceneColorTemperature }
            : { color: sceneColor }),
        };
        const targets =
          existingScene?.targets.map((target) => ({ ...target, state })) ??
          (selectedGroup !== null
            ? [
                {
                  id: createEntityId('target'),
                  targetType: 'group' as const,
                  targetId: selectedGroup.id,
                  state,
                },
              ]
            : activeDevice !== null
              ? [
                  {
                    id: createEntityId('target'),
                    targetType: 'device' as const,
                    targetId: activeDevice.id,
                    state,
                  },
                ]
              : []);
        if (targets.length === 0) throw new Error('Select a group or device first');
        await repository.saveScene({
          id: editingSceneId ?? createEntityId('scene'),
          name: sceneName,
          kind: 'custom',
          nativeSceneId: null,
          targets,
        });
        setIsSceneEditorOpen(false);
        setEditingSceneId(null);
      },
      editingSceneId === null ? 'Scene created' : 'Scene updated',
    );
  }

  function deleteScene() {
    if (editingSceneId === null) return;
    Alert.alert('Delete scene?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void runOperation(async () => {
            await repository.deleteScene(editingSceneId);
            setIsSceneEditorOpen(false);
            setEditingSceneId(null);
          }, 'Scene deleted'),
      },
    ]);
  }
}

function Panel({
  title,
  icon,
  actionLabel,
  actionIcon,
  onAction,
  children,
}: {
  title: string;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  actionLabel?: string;
  actionIcon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  onAction?: () => void;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <View style={styles.panelHeader}>
        <View style={styles.panelHeading}>
          {icon !== undefined && (
            <MaterialCommunityIcons color={theme.accent} name={icon} size={25} />
          )}
          <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>{title}</Text>
        </View>
        {actionLabel && onAction && (
          <Pressable onPress={onAction} style={styles.panelAction}>
            {actionIcon !== undefined && (
              <MaterialCommunityIcons color={theme.accent} name={actionIcon} size={19} />
            )}
            <Text style={[styles.panelActionText, { color: theme.accent }]}>{actionLabel}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

function ActionButton({
  label,
  icon,
  onPress,
  primary = false,
  destructive = false,
}: {
  label: string;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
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
      {icon !== undefined && (
        <MaterialCommunityIcons
          color={destructive ? theme.error : primary ? '#ffffff' : theme.textPrimary}
          name={icon}
          size={19}
        />
      )}
      <Text
        style={{
          color: destructive ? theme.error : primary ? '#ffffff' : theme.textPrimary,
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
        <Pressable key={device.id} onPress={() => onToggle(device.id)} style={styles.selectionRow}>
          <MaterialCommunityIcons
            color={selectedIds.has(device.id) ? theme.accent : theme.textSecondary}
            name={selectedIds.has(device.id) ? 'checkbox-marked' : 'checkbox-blank-outline'}
            size={23}
          />
          <MaterialCommunityIcons color={theme.textSecondary} name="lightbulb-outline" size={22} />
          <Text style={{ color: theme.textPrimary }}>{device.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function ControlRow({ label, children }: { label: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <View style={styles.controlRow}>
      <Text style={[styles.controlLabel, { color: theme.textPrimary }]}>{label}</Text>
      <View style={styles.buttonRow}>{children}</View>
    </View>
  );
}

function LevelControl({
  value,
  suffix,
  stops,
  onChange,
  warm = false,
}: {
  value: number;
  suffix: string;
  stops: readonly number[];
  onChange: (value: number) => void;
  warm?: boolean;
}) {
  const { theme } = useTheme();
  const minimum = stops[0] ?? 0;
  const maximum = stops[stops.length - 1] ?? 100;
  const progress = Math.max(0, Math.min(1, (value - minimum) / (maximum - minimum)));

  return (
    <View style={styles.levelRow}>
      <View style={[styles.levelTrack, { backgroundColor: theme.border }]}>
        <View
          style={[
            styles.levelFill,
            { backgroundColor: warm ? '#ffd071' : theme.accent, width: `${progress * 100}%` },
          ]}
        />
        {stops.map((stop) => (
          <Pressable
            accessibilityLabel={`Set to ${stop}${suffix}`}
            key={stop}
            onPress={() => onChange(stop)}
            style={styles.levelStop}
          />
        ))}
      </View>
      <Text style={[styles.levelValue, { color: theme.textPrimary }]}>
        {value}
        {suffix}
      </Text>
    </View>
  );
}

function MutedText({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return <Text style={{ color: theme.textSecondary, marginVertical: 8 }}>{children}</Text>;
}
function themedBorder(theme: ReturnType<typeof useTheme>['theme']) {
  return {
    borderColor: theme.border,
    color: theme.textPrimary,
    backgroundColor: theme.panelMuted,
  };
}

const styles = StyleSheet.create({
  screen: { minHeight: 752, padding: 22, gap: 14 },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 16, marginTop: 4 },
  headingActions: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  message: { fontSize: 14 },
  columns: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  leftColumn: { flex: 0.82, flexDirection: 'column-reverse', gap: 14 },
  rightColumn: { flex: 1.78, flexDirection: 'column-reverse', gap: 14 },
  detailColumns: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  controlColumn: { flex: 1.65 },
  groupDevicesColumn: { flex: 1 },
  panel: { borderWidth: 1, borderRadius: 10, padding: 14, gap: 10 },
  panelHeader: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panelHeading: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  panelTitle: { fontSize: 19, fontWeight: '700' },
  panelAction: {
    minHeight: 42,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  panelActionText: { fontSize: 15, fontWeight: '500' },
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
    flexDirection: 'row',
    gap: 7,
  },
  listRow: {
    minHeight: 62,
    borderTopWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  rowGrow: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  groupDeviceCard: {
    minHeight: 76,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  controlTabs: {
    minHeight: 46,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
  },
  activeTab: { height: 46, borderBottomWidth: 3, justifyContent: 'center', paddingHorizontal: 18 },
  tabText: { fontSize: 14, fontWeight: '500', paddingBottom: 13 },
  quickActions: { borderTopWidth: 1, paddingTop: 12, gap: 9 },
  quickActionsTitle: { fontSize: 15, fontWeight: '700' },
  quickActionRow: { flexDirection: 'row', gap: 9 },
  sceneGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sceneTile: {
    width: '31.8%',
    minHeight: 76,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  sceneEditButton: {
    marginLeft: 'auto',
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: '#00000099',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  sceneModal: {
    width: 580,
    maxWidth: '100%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 22,
    gap: 17,
  },
  groupModal: {
    width: 560,
    maxWidth: '100%',
    maxHeight: '90%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 22,
    gap: 15,
  },
  favoriteRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 23, fontWeight: '700', marginBottom: 3 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  modalActions: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 6 },
  modalActionSpacer: { flex: 1 },
  selectedColor: { borderColor: '#ffffff', borderWidth: 4 },
  selectionRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 6,
  },
  controlRow: { gap: 8, marginVertical: 6 },
  controlLabel: { fontSize: 15, fontWeight: '600' },
  levelRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  levelTrack: {
    flex: 1,
    height: 12,
    borderRadius: 6,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  levelFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 6 },
  levelStop: { flex: 1, minHeight: 36, marginTop: -12 },
  levelValue: { minWidth: 58, fontSize: 15, textAlign: 'right' },
  colorButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#ffffff55',
  },
});
