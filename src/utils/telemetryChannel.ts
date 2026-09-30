/**
 * Real-Time Scale Telemetry Channel
 * Enables sub-millisecond multi-window synchronization between the operator's
 * weighbridge terminal and secondary outdoor driver monitors, scoreboards,
 * HDMI displays, tablets, or remote gate booths.
 */

export interface ScaleTelemetryPayload {
  liveWeight: number;
  isStable: boolean;
  vehicleNumber?: string;
  customerName?: string;
  materialName?: string;
  firstWeight?: number;
  secondWeight?: number;
  netWeight?: number;
  transactionNo?: string;
  weighbridgeName?: string;
  companyName?: string;
  timestamp: number;
  displayTheme?: 'night' | 'day-sunlight';
  ledColor?: 'emerald' | 'amber' | 'ruby' | 'white';
}

const BROADCAST_CHANNEL_NAME = 'weighbridge_driver_telemetry_channel';
const LOCAL_STORAGE_KEY = 'weighbridge_driver_live_telemetry';

let broadcastChannel: BroadcastChannel | null = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
  }
} catch (e) {
  // BroadcastChannel unavailable in older environments
}

/**
 * Broadcasts live scale telemetry to any secondary screens, popouts, or external tabs.
 */
export function broadcastTelemetry(payload: ScaleTelemetryPayload): void {
  const data = {
    ...payload,
    timestamp: Date.now()
  };

  // 1. Send via BroadcastChannel for zero-latency inter-window message passing
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage(data);
    } catch {
      // Fallback
    }
  }

  // 2. Persist to localStorage to support storage events across windows
  // and so newly opened secondary windows can read immediate current scale state
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // quota exceeded or privacy mode
  }
}

/**
 * Retrieves the latest cached scale telemetry payload
 */
export function getLatestCachedTelemetry(): ScaleTelemetryPayload | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Subscribes to live scale updates from the primary operator scale console.
 * Returns an unsubscribe cleanup function.
 */
export function subscribeTelemetry(callback: (payload: ScaleTelemetryPayload) => void): () => void {
  // First, deliver any existing cached state immediately so the 2nd monitor doesn't show blank/0
  const initial = getLatestCachedTelemetry();
  if (initial) {
    callback(initial);
  }

  // 1. BroadcastChannel listener
  const handleBcMessage = (event: MessageEvent<ScaleTelemetryPayload>) => {
    if (event.data && typeof event.data.liveWeight === 'number') {
      callback(event.data);
    }
  };

  if (broadcastChannel) {
    broadcastChannel.addEventListener('message', handleBcMessage);
  }

  // 2. Storage event listener (fires in other windows on the same origin when localStorage is written)
  const handleStorage = (event: StorageEvent) => {
    if (event.key === LOCAL_STORAGE_KEY && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue);
        if (parsed && typeof parsed.liveWeight === 'number') {
          callback(parsed);
        }
      } catch {
        // invalid JSON
      }
    }
  };

  window.addEventListener('storage', handleStorage);

  return () => {
    if (broadcastChannel) {
      broadcastChannel.removeEventListener('message', handleBcMessage);
    }
    window.removeEventListener('storage', handleStorage);
  };
}

/**
 * Opens a dedicated live Driver Remote Scoreboard window targeting the secondary monitor.
 * Automatically attempts to calculate monitor offsets or uses the Multi-Screen Window API.
 */
export async function openDriverDisplayWindow(): Promise<Window | null> {
  const width = 1280;
  const height = 800;
  
  // Standard secondary monitor offset calculation:
  // Usually secondary monitor is positioned immediately to the right of the primary screen
  let left = window.screen.availWidth || window.screen.width || 1920;
  let top = 0;

  // Modern Window Management API (Chrome 100+)
  if ('getScreenDetails' in window) {
    try {
      // @ts-ignore
      const screenDetails = await window.getScreenDetails();
      // Find secondary screen
      const secondaryScreen = screenDetails.screens.find((s: any) => !s.isPrimary);
      if (secondaryScreen) {
        left = secondaryScreen.availLeft ?? secondaryScreen.left ?? left;
        top = secondaryScreen.availTop ?? secondaryScreen.top ?? 0;
      }
    } catch {
      // User declined permission or not supported, continue with default offset
    }
  }

  const driverUrl = `${window.location.origin}${window.location.pathname}?view=driver-display`;
  const windowFeatures = `left=${left},top=${top},width=${width},height=${height},menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=no`;

  try {
    const newWindow = window.open(driverUrl, 'WeighbridgeDriverDisplay', windowFeatures);
    if (newWindow) {
      newWindow.focus();
      return newWindow;
    }
  } catch (e) {
    console.error('Failed to open driver window:', e);
  }
  return null;
}
