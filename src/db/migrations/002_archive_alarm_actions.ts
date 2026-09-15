import { DatabaseMigration } from './types';

export const archiveAlarmActionsMigration: DatabaseMigration = {
  version: 2,
  name: 'archive_alarm_actions',
  migrate: async (database) => {
    await database.execAsync(`
      ALTER TABLE alarm_actions
      ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1));

      CREATE INDEX idx_alarm_actions_current
      ON alarm_actions(alarm_id, archived, sort_order);
    `);
  },
};
