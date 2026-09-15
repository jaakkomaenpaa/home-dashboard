import {
  getEligibleOccurrence,
  getNextOccurrence,
  isExpiredOneTimeAlarm,
  selectWinningOccurrence,
} from '@/domain/alarms/occurrences';
import { Alarm } from '@/domain/alarms/types';

function alarm(overrides: Partial<Alarm> = {}): Alarm {
  return {
    id: 'alarm-a',
    isEnabled: true,
    scheduleType: 'recurring',
    startTimeLocal: '07:30',
    endTimeLocal: '08:00',
    oneTimeDate: null,
    weekdays: [1],
    actions: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('alarm occurrence calculation', () => {
  it('applies weekday recurrence with an inclusive start and exclusive end', () => {
    expect(
      getEligibleOccurrence(alarm(), new Date(2026, 8, 14, 7, 30, 0)),
    ).not.toBeNull();
    expect(
      getEligibleOccurrence(alarm(), new Date(2026, 8, 14, 7, 59, 59)),
    ).not.toBeNull();
    expect(
      getEligibleOccurrence(alarm(), new Date(2026, 8, 14, 8, 0, 0)),
    ).toBeNull();
    expect(
      getEligibleOccurrence(alarm(), new Date(2026, 8, 14, 7, 29, 59)),
    ).toBeNull();
    expect(
      getEligibleOccurrence(alarm(), new Date(2026, 8, 15, 7, 45)),
    ).toBeNull();
  });

  it('calculates one-time occurrences and expiration', () => {
    const oneTime = alarm({
      scheduleType: 'one_time',
      oneTimeDate: '2026-09-15',
      weekdays: [],
    });
    expect(
      getEligibleOccurrence(oneTime, new Date(2026, 8, 15, 7, 45)),
    ).not.toBeNull();
    expect(isExpiredOneTimeAlarm(oneTime, new Date(2026, 8, 15, 8, 0))).toBe(
      true,
    );
  });

  it('supports overnight windows anchored to the selected start weekday', () => {
    const overnight = alarm({ startTimeLocal: '23:00', endTimeLocal: '01:00' });
    const occurrence = getEligibleOccurrence(
      overnight,
      new Date(2026, 8, 15, 0, 30),
    );
    expect(occurrence?.occurrenceKey).toContain('2026-09-14:23:00:00');
    expect(
      getEligibleOccurrence(overnight, new Date(2026, 8, 15, 1, 0)),
    ).toBeNull();
  });

  it('finds the current or next recurring occurrence', () => {
    expect(
      getNextOccurrence(
        alarm(),
        new Date(2026, 8, 14, 7, 45),
      )?.start.getHours(),
    ).toBe(7);
    expect(
      getNextOccurrence(alarm(), new Date(2026, 8, 14, 8, 0))?.start.getDate(),
    ).toBe(21);
  });

  it('selects earliest start, then creation time, then stable ID', () => {
    const instant = new Date(2026, 8, 14, 7, 45);
    const early = alarm({
      id: 'early',
      startTimeLocal: '07:00',
      createdAt: '2026-02-01T00:00:00.000Z',
    });
    const old = alarm({ id: 'z-id', createdAt: '2026-01-01T00:00:00.000Z' });
    const sameAgeLowerId = alarm({ id: 'a-id', createdAt: old.createdAt });
    const candidates = [early, old, sameAgeLowerId].map((item) => ({
      alarm: item,
      occurrence: getEligibleOccurrence(item, instant)!,
    }));
    expect(selectWinningOccurrence(candidates)?.alarm.id).toBe('early');
    expect(selectWinningOccurrence(candidates.slice(1))?.alarm.id).toBe('a-id');
  });
});
