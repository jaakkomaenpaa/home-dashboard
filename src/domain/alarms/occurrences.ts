import { Alarm, AlarmOccurrence } from './types';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

type TimeParts = { hour: number; minute: number; second: number };

export function validateAlarmSchedule(
  alarm: Pick<
    Alarm,
    | 'scheduleType'
    | 'startTimeLocal'
    | 'endTimeLocal'
    | 'oneTimeDate'
    | 'weekdays'
  >,
): void {
  parseTime(alarm.startTimeLocal);
  parseTime(alarm.endTimeLocal);
  if (alarm.scheduleType === 'recurring') {
    if (alarm.weekdays.length === 0)
      throw new Error('Select at least one weekday');
    if (
      alarm.weekdays.some(
        (weekday) => !Number.isInteger(weekday) || weekday < 1 || weekday > 7,
      )
    ) {
      throw new Error('Alarm weekdays must be ISO weekdays from 1 to 7');
    }
    if (alarm.oneTimeDate !== null)
      throw new Error('Recurring alarms cannot have a one-time date');
  } else if (
    alarm.oneTimeDate === null ||
    !DATE_PATTERN.test(alarm.oneTimeDate)
  ) {
    throw new Error('One-time alarms require a YYYY-MM-DD date');
  }
}

export function getEligibleOccurrence(
  alarm: Alarm,
  instant: Date,
): AlarmOccurrence | null {
  if (!alarm.isEnabled) return null;
  validateAlarmSchedule(alarm);
  const candidates = getCandidateStartDates(alarm, instant);
  for (const startDate of candidates) {
    const occurrence = createOccurrence(alarm, startDate);
    if (
      occurrence.start.getTime() <= instant.getTime() &&
      instant.getTime() < occurrence.end.getTime()
    ) {
      return occurrence;
    }
  }
  return null;
}

export function getNextOccurrence(
  alarm: Alarm,
  after: Date,
): AlarmOccurrence | null {
  if (!alarm.isEnabled) return null;
  validateAlarmSchedule(alarm);
  if (alarm.scheduleType === 'one_time') {
    const occurrence = createOccurrence(
      alarm,
      parseLocalDate(alarm.oneTimeDate!),
    );
    return occurrence.end.getTime() > after.getTime() ? occurrence : null;
  }
  const today = startOfLocalDay(after);
  for (let offset = -1; offset <= 7; offset += 1) {
    const date = addLocalDays(today, offset);
    if (!alarm.weekdays.includes(getIsoWeekday(date))) continue;
    const occurrence = createOccurrence(alarm, date);
    if (occurrence.end.getTime() > after.getTime()) return occurrence;
  }
  return null;
}

export function isExpiredOneTimeAlarm(alarm: Alarm, instant: Date): boolean {
  if (alarm.scheduleType !== 'one_time') return false;
  validateAlarmSchedule(alarm);
  return (
    createOccurrence(alarm, parseLocalDate(alarm.oneTimeDate!)).end.getTime() <=
    instant.getTime()
  );
}

export function selectWinningOccurrence(
  occurrences: { alarm: Alarm; occurrence: AlarmOccurrence }[],
) {
  return (
    [...occurrences].sort(
      (left, right) =>
        left.occurrence.start.getTime() - right.occurrence.start.getTime() ||
        left.alarm.createdAt.localeCompare(right.alarm.createdAt) ||
        left.alarm.id.localeCompare(right.alarm.id),
    )[0] ?? null
  );
}

function getCandidateStartDates(alarm: Alarm, instant: Date): Date[] {
  if (alarm.scheduleType === 'one_time')
    return [parseLocalDate(alarm.oneTimeDate!)];
  const today = startOfLocalDay(instant);
  return [addLocalDays(today, -1), today].filter((date) =>
    alarm.weekdays.includes(getIsoWeekday(date)),
  );
}

function createOccurrence(alarm: Alarm, startDate: Date): AlarmOccurrence {
  const startParts = parseTime(alarm.startTimeLocal);
  const endParts = parseTime(alarm.endTimeLocal);
  const start = withLocalTime(startDate, startParts);
  let end = withLocalTime(startDate, endParts);
  if (end.getTime() <= start.getTime()) end = addLocalDays(end, 1);
  const localDate = formatLocalDate(startDate);
  return {
    alarmId: alarm.id,
    occurrenceKey: `${alarm.id}:${localDate}:${normalizeTime(alarm.startTimeLocal)}`,
    scheduledStartAt: start.toISOString(),
    scheduledEndAt: end.toISOString(),
    start,
    end,
  };
}

function parseTime(value: string): TimeParts {
  const match = TIME_PATTERN.exec(value);
  if (match === null) throw new Error('Alarm times must use HH:mm or HH:mm:ss');
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = Number(match[3] ?? 0);
  if (hour > 23 || minute > 59 || second > 59)
    throw new Error('Alarm time is outside the valid clock range');
  return { hour, minute, second };
}

function normalizeTime(value: string): string {
  const time = parseTime(value);
  return `${pad(time.hour)}:${pad(time.minute)}:${pad(time.second)}`;
}

function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year!, month! - 1, day!);
  if (formatLocalDate(date) !== value)
    throw new Error('One-time alarm date is invalid');
  return date;
}

function withLocalTime(date: Date, time: TimeParts): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    time.hour,
    time.minute,
    time.second,
    0,
  );
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addLocalDays(date: Date, days: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  );
}

function getIsoWeekday(date: Date): number {
  return date.getDay() === 0 ? 7 : date.getDay();
}

function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}
