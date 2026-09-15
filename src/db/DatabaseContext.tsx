import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useState,
} from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { DatabaseConnection } from '@/db/connection';
import { openHomeHubDatabase } from '@/db/database';
import { useTheme } from '@/theme/ThemeContext';

const DatabaseContext = createContext<DatabaseConnection | null>(null);

export function DatabaseProvider({ children }: PropsWithChildren) {
  const { theme } = useTheme();
  const [database, setDatabase] = useState<DatabaseConnection | null>(null);
  const [startupError, setStartupError] = useState<Error | null>(null);

  useEffect(() => {
    let isMounted = true;

    openHomeHubDatabase()
      .then((openedDatabase) => {
        if (isMounted) {
          setDatabase(openedDatabase);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setStartupError(
            error instanceof Error
              ? error
              : new Error('Unknown database initialization failure'),
          );
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (startupError !== null) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.background }]}>
        <Text style={[styles.errorTitle, { color: theme.error }]}>
          Database setup failed
        </Text>
        <Text style={[styles.message, { color: theme.textSecondary }]}>
          {startupError.message}
        </Text>
      </View>
    );
  }

  if (database === null) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.accent} size="large" />
        <Text style={[styles.message, { color: theme.textSecondary }]}>
          Preparing Home Hub…
        </Text>
      </View>
    );
  }

  return (
    <DatabaseContext.Provider value={database}>
      {children}
    </DatabaseContext.Provider>
  );
}

export function useDatabase(): DatabaseConnection {
  const database = useContext(DatabaseContext);

  if (database === null) {
    throw new Error(
      'useDatabase must be used inside an initialized DatabaseProvider',
    );
  }

  return database;
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorTitle: { fontSize: 22, fontWeight: '700' },
  message: { fontSize: 15, lineHeight: 22, marginTop: 12, textAlign: 'center' },
});
