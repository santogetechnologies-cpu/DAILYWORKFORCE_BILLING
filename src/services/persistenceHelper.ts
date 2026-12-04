import { supabase } from '../lib/supabase/client';

export function loadCache<T>(key: string, defaultValue: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaultValue;
    const item = window.localStorage.getItem(key);
    if (!item) return defaultValue;
    return JSON.parse(item) as T;
  } catch (e) {
    console.warn(`[persistence] Failed to load cache for ${key}`, e);
    return defaultValue;
  }
}

export function saveCache<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn(`[persistence] Failed to save cache for ${key}`, e);
  }
}

export class BaseStore {
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  protected notify() {
    this.listeners.forEach(fn => {
      try {
        fn();
      } catch (e) {
        console.error('[Store] Listener error:', e);
      }
    });
  }
}

/**
 * Removes virtual / client-only nested relation properties (objects/arrays)
 * so they don't cause PostgreSQL column-not-found errors during Supabase insert/update.
 * Tables where customer_name is a real column (e.g. customer_enquiries, site_surveys)
 * preserve customer_name.
 */
export function cleanForDb<T extends Record<string, any>>(
  obj: T,
  ignoreKeys: string[] = [],
  table?: string
): Record<string, any> {
  const result: Record<string, any> = {};

  // customer_name is a virtual join property on works/contracts/invoices/quotations,
  // but a REAL column on customer_enquiries and site_surveys.
  const tableIgnores: Record<string, string[]> = {
    works: ['customer_name'],
    contracts: ['customer_name'],
    invoices: ['customer_name'],
    quotations: ['customer_name'],
  };
  const extraIgnores = table && tableIgnores[table] ? tableIgnores[table] : [];

  const defaultIgnore = new Set([
    'customer',
    'stages',
    'snags',
    'sites',
    'worker',
    'work_title',
    'items',
    'lines',
    'spares',
    'visits',
    'claims',
    ...extraIgnores,
    ...ignoreKeys,
  ]);

  const jsonbKeys = new Set(['old_data', 'new_data', 'permissions']);

  for (const [key, value] of Object.entries(obj)) {
    if (defaultIgnore.has(key)) continue;
    // Don't exclude null, strings, numbers, booleans
    if (value === undefined) continue;
    if (jsonbKeys.has(key)) {
      result[key] = value;
      continue;
    }
    if (typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date)) {
      // Nested object relation
      continue;
    }
    if (Array.isArray(value) && (key.endsWith('s') || key === 'items')) {
      // Relation array
      continue;
    }
    result[key] = value;
  }
  return result;
}

/**
 * Tables that are offline-first / local-cache managed until provisioned in Supabase.
 * Cleaned to empty so all operational modules persist directly to Supabase.
 */
export const LOCAL_ONLY_TABLES = new Set<string>();

// =========================================================================
// OFFLINE SYNCHRONIZATION QUEUE (PDF Module 12 & Enterprise Guardrails)
// =========================================================================

export interface SyncQueueItem {
  id: string;
  table: string;
  operation: 'insert' | 'update' | 'delete';
  recordId: string;
  payload: Record<string, any>;
  timestamp: number;
  retryCount: number;
  lastError?: string;
}

const OFFLINE_QUEUE_KEY = 'erp_offline_sync_queue';

export function getSyncQueue(): SyncQueueItem[] {
  return loadCache<SyncQueueItem[]>(OFFLINE_QUEUE_KEY, []);
}

export function saveSyncQueue(queue: SyncQueueItem[]): void {
  saveCache(OFFLINE_QUEUE_KEY, queue);
}

export function addToSyncQueue(item: {
  table: string;
  operation: 'insert' | 'update' | 'delete';
  recordId: string;
  payload?: Record<string, any>;
}): void {
  const queue = getSyncQueue();
  const existingIdx = queue.findIndex(
    q => q.table === item.table && q.recordId === item.recordId && q.operation === item.operation
  );

  if (existingIdx >= 0) {
    // Update existing queued action with latest payload
    queue[existingIdx].payload = { ...queue[existingIdx].payload, ...item.payload };
    queue[existingIdx].timestamp = Date.now();
  } else {
    queue.push({
      id: `${item.table}-${item.recordId}-${Date.now()}`,
      table: item.table,
      operation: item.operation,
      recordId: item.recordId,
      payload: item.payload || {},
      timestamp: Date.now(),
      retryCount: 0,
    });
  }
  saveSyncQueue(queue);
}

export function clearQueuedRecord(table: string, recordId: string): void {
  const queue = getSyncQueue();
  const filtered = queue.filter(q => !(q.table === table && q.recordId === recordId));
  if (filtered.length !== queue.length) {
    saveSyncQueue(filtered);
  }
}

export function getQueuedRecordIds(table: string): Set<string> {
  const queue = getSyncQueue();
  return new Set(queue.filter(q => q.table === table).map(q => q.recordId));
}

function isNetworkIssue(error: any): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    msg.includes('network') ||
    msg.includes('fetch') ||
    msg.includes('failed to fetch') ||
    msg.includes('connection') ||
    msg.includes('offline') ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  );
}

// Error monitoring and reporting
let lastDbError: string | null = null;
type DbErrorListener = (err: { table: string; operation: string; message: string; timestamp: number }) => void;
const dbErrorListeners = new Set<DbErrorListener>();

export function getLastDbError(): string | null {
  return lastDbError;
}

export function onDbError(fn: DbErrorListener): () => void {
  dbErrorListeners.add(fn);
  return () => dbErrorListeners.delete(fn);
}

function notifyDbError(table: string, operation: string, message: string) {
  lastDbError = message;
  dbErrorListeners.forEach(fn => {
    try {
      fn({ table, operation, message, timestamp: Date.now() });
    } catch (e) {
      console.error('[Persistence] Error listener failure:', e);
    }
  });
}

/**
 * Synchronizes any queued offline mutations with Supabase.
 */
export async function syncOfflineQueue(): Promise<{ processed: number; succeeded: number; failed: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { processed: 0, succeeded: 0, failed: 0 };
  }

  const queue = getSyncQueue();
  if (queue.length === 0) {
    return { processed: 0, succeeded: 0, failed: 0 };
  }

  let succeeded = 0;
  let failed = 0;
  const remaining: SyncQueueItem[] = [];

  for (const item of queue) {
    try {
      if (item.operation === 'insert') {
        const { error } = await supabase.from(item.table).insert(item.payload);
        if (error) {
          if (error.code === '23505') {
            // Already synced / duplicate key: treat as successful
            succeeded++;
          } else {
            item.retryCount++;
            item.lastError = error.message;
            if (item.retryCount < 5) remaining.push(item);
            failed++;
          }
        } else {
          succeeded++;
        }
      } else if (item.operation === 'update') {
        const { error } = await supabase.from(item.table).update(item.payload).eq('id', item.recordId);
        if (error) {
          item.retryCount++;
          item.lastError = error.message;
          if (item.retryCount < 5) remaining.push(item);
          failed++;
        } else {
          succeeded++;
        }
      } else if (item.operation === 'delete') {
        const { error } = await supabase.from(item.table).delete().eq('id', item.recordId);
        if (error) {
          item.retryCount++;
          item.lastError = error.message;
          if (item.retryCount < 5) remaining.push(item);
          failed++;
        } else {
          succeeded++;
        }
      }
    } catch (err: any) {
      item.retryCount++;
      item.lastError = err?.message || String(err);
      if (item.retryCount < 5) remaining.push(item);
      failed++;
    }
  }

  saveSyncQueue(remaining);
  return { processed: queue.length, succeeded, failed };
}

// Background event listener for online resumption
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.info('[Persistence] Network restored. Synchronizing offline queue...');
    syncOfflineQueue();
  });
}

// =========================================================================
// SAFE CRUD HELPERS WITH ERROR REPORTING & OFFLINE RESILIENCE
// =========================================================================

export async function safeInsert<T extends Record<string, any>>(
  table: string,
  row: T,
  ignoreKeys: string[] = []
): Promise<T | null> {
  if (LOCAL_ONLY_TABLES.has(table)) {
    return null;
  }

  const payload = cleanForDb(row, ignoreKeys, table);
  const recordId = row.id || (payload.id as string) || '';

  // Check offline state
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    addToSyncQueue({ table, operation: 'insert', recordId, payload });
    return row;
  }

  try {
    const { error } = await supabase.from(table).insert(payload);
    if (error) {
      notifyDbError(table, 'insert', error.message);
      if (isNetworkIssue(error)) {
        addToSyncQueue({ table, operation: 'insert', recordId, payload });
        return row;
      }
      console.error(`[Supabase safeInsert error] ${table}:`, error.message);
      return null;
    }
    clearQueuedRecord(table, recordId);
    return row;
  } catch (err: any) {
    const errMsg = err?.message || String(err);
    notifyDbError(table, 'insert', errMsg);
    if (isNetworkIssue(err)) {
      addToSyncQueue({ table, operation: 'insert', recordId, payload });
      return row;
    }
    console.error(`[Supabase safeInsert exception] ${table}:`, errMsg);
    return null;
  }
}

export async function safeUpdate<T extends Record<string, any>>(
  table: string,
  id: string,
  updates: Partial<T>,
  ignoreKeys: string[] = []
): Promise<T | null> {
  if (LOCAL_ONLY_TABLES.has(table)) {
    return null;
  }

  const payload = cleanForDb(updates, ignoreKeys, table);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    addToSyncQueue({ table, operation: 'update', recordId: id, payload });
    return updates as T;
  }

  try {
    const { error } = await supabase.from(table).update(payload).eq('id', id);
    if (error) {
      notifyDbError(table, 'update', error.message);
      if (isNetworkIssue(error)) {
        addToSyncQueue({ table, operation: 'update', recordId: id, payload });
        return updates as T;
      }
      console.error(`[Supabase safeUpdate error] ${table}:`, error.message);
      return null;
    }
    clearQueuedRecord(table, id);
    return updates as T;
  } catch (err: any) {
    const errMsg = err?.message || String(err);
    notifyDbError(table, 'update', errMsg);
    if (isNetworkIssue(err)) {
      addToSyncQueue({ table, operation: 'update', recordId: id, payload });
      return updates as T;
    }
    console.error(`[Supabase safeUpdate exception] ${table}:`, errMsg);
    return null;
  }
}

export async function safeDelete(table: string, id: string): Promise<boolean> {
  if (LOCAL_ONLY_TABLES.has(table)) {
    return false;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    addToSyncQueue({ table, operation: 'delete', recordId: id });
    return true;
  }

  try {
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) {
      notifyDbError(table, 'delete', error.message);
      if (isNetworkIssue(error)) {
        addToSyncQueue({ table, operation: 'delete', recordId: id });
        return true;
      }
      console.error(`[Supabase safeDelete error] ${table}:`, error.message);
      return false;
    }
    clearQueuedRecord(table, id);
    return true;
  } catch (err: any) {
    const errMsg = err?.message || String(err);
    notifyDbError(table, 'delete', errMsg);
    if (isNetworkIssue(err)) {
      addToSyncQueue({ table, operation: 'delete', recordId: id });
      return true;
    }
    console.error(`[Supabase safeDelete exception] ${table}:`, errMsg);
    return false;
  }
}

export async function safeFetch<T>(
  table: string,
  queryBuilder?: (q: any) => any
): Promise<T[] | null> {
  if (LOCAL_ONLY_TABLES.has(table)) {
    return null;
  }
  try {
    let query = supabase.from(table).select('*');
    if (queryBuilder) {
      query = queryBuilder(query);
    }
    const { data, error } = await query;
    if (error) {
      if (!error.message?.includes('schema cache')) {
        console.warn(`[Supabase safeFetch] ${table}:`, error.message);
      }
      return null;
    }
    return (data || []) as T[];
  } catch (err: any) {
    console.warn(`[Supabase safeFetch error] ${table}:`, err?.message || err);
    return null;
  }
}
