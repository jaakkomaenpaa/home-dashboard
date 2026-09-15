import { DatabaseConnection } from '@/db/connection';

export type DatabaseMigration = {
  version: number;
  name: string;
  migrate: (database: DatabaseConnection) => Promise<void>;
};
