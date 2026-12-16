export type StoreSyncTopic =
  | 'orders'
  | 'products'
  | 'ads'
  | 'background'
  | 'ratings'
  | 'store'
  | 'payment_settings'
  | 'push_alert';

export interface StorePushAlertPayload {
  targetRole?: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  receiptNumber?: string;
  title?: string;
  body?: string;
  data?: {
    targetRole?: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
    storeId?: number;
    receiptNumber?: string;
    status?: string;
    url?: string;
  };
}

export interface StoreSyncEvent {
  storeId: number;
  topic: StoreSyncTopic;
  detail?: string;
  at: number;
  targetRole?: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  receiptNumber?: string;
  title?: string;
  body?: string;
  payload?: StorePushAlertPayload;
}

export const STORE_SYNC_WINDOW_EVENT = 'sba:store-sync';

export function dispatchLocalStoreSync(
  topic: StoreSyncTopic,
  storeId: number,
  detail?: string
): void {
  if (typeof window === 'undefined') return;
  const payload: StoreSyncEvent = {
    storeId,
    topic,
    detail,
    at: Date.now(),
  };
  window.dispatchEvent(new CustomEvent<StoreSyncEvent>(STORE_SYNC_WINDOW_EVENT, { detail: payload }));
}

export function subscribeToStoreEvents(
  storeId: number,
  onEvent: (event: StoreSyncEvent) => void
): () => void {
  if (
    typeof window === 'undefined' ||
    typeof EventSource === 'undefined' ||
    !Number.isInteger(storeId) ||
    storeId <= 0
  ) {
    return () => {};
  }

  let closed = false;
  let source: EventSource | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    if (closed) return;
    try {
      source = new EventSource(`/api/stores/${storeId}/events`);
      source.addEventListener('store-sync', (ev: MessageEvent) => {
        if (closed) return;
        try {
          const parsed = JSON.parse(String(ev.data || '{}')) as Partial<StoreSyncEvent> &
            StorePushAlertPayload;
          if (!parsed.topic) return;
          const resolvedPayload: StorePushAlertPayload | undefined =
            parsed.payload ||
            (parsed.topic === 'push_alert' || parsed.title
              ? {
                  targetRole: parsed.targetRole,
                  receiptNumber: parsed.receiptNumber,
                  title: parsed.title,
                  body: parsed.body,
                  data: parsed.data || {
                    targetRole: parsed.targetRole,
                    storeId: Number(parsed.storeId) || storeId,
                    receiptNumber: parsed.receiptNumber,
                  },
                }
              : undefined);
          const syncEvent: StoreSyncEvent = {
            storeId: Number(parsed.storeId) || storeId,
            topic: parsed.topic,
            detail: parsed.detail,
            at: Number(parsed.at) || Date.now(),
            targetRole: parsed.targetRole,
            receiptNumber: parsed.receiptNumber,
            title: parsed.title,
            body: parsed.body,
            payload: resolvedPayload,
          };
          onEvent(syncEvent);
        } catch {
          // ignore malformed SSE event
        }
      });

      source.onerror = () => {
        if (source) {
          source.close();
          source = null;
        }
        if (!closed && !reconnectTimer) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connect();
          }, 4000);
        }
      };
    } catch {
      // ignore unsupported EventSource errors
    }
  };

  connect();

  return () => {
    closed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (source) {
      source.close();
      source = null;
    }
  };
}

export function subscribeToPublicStoresEvents(
  onEvent: (detail: { storeId?: number; isOpen?: boolean; at?: number }) => void
): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {};
  }

  let closed = false;
  let source: EventSource | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    if (closed) return;
    try {
      source = new EventSource('/api/stores/events');
      source.addEventListener('stores-sync', (ev: MessageEvent) => {
        if (closed) return;
        try {
          const parsed = JSON.parse(String(ev.data || '{}')) as {
            storeId?: number;
            isOpen?: boolean;
            at?: number;
          };
          onEvent(parsed);
        } catch {
          onEvent({});
        }
      });

      source.onerror = () => {
        if (source) {
          source.close();
          source = null;
        }
        if (!closed && !reconnectTimer) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connect();
          }, 4000);
        }
      };
    } catch {
      // ignore unsupported EventSource errors
    }
  };

  connect();

  return () => {
    closed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (source) {
      source.close();
      source = null;
    }
  };
}

