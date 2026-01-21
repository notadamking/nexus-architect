import { useEffect } from 'react';
import { useStore } from './store';
import { useWebSocket } from './hooks/useWebSocket';
import { useHydration } from './hooks/useHydration';
import { useConfigPersistence } from './hooks/useConfigPersistence';
import { useFileRestoration } from './hooks/useFileRestoration';
import { AppShell } from './components/layout/AppShell';

export function App() {
  const { connect, disconnect } = useWebSocket();
  const { hydrate } = useHydration();
  const connectionState = useStore((s) => s.connection.state);
  const setOnline = useStore((s) => s.setOnline);

  // Persist UI state changes to config
  useConfigPersistence();

  // Restore previously open files from config
  useFileRestoration();

  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  // Track browser online/offline status
  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOnline]);

  useEffect(() => {
    if (connectionState === 'connected') {
      hydrate();
    }
  }, [connectionState, hydrate]);

  return (
    <div className="app">
      <AppShell />
    </div>
  );
}
