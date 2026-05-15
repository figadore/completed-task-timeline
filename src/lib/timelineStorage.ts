export interface TimelineItem {
  id: string;
  title: string;
  date: Date;
}

interface PocketBaseRecord {
  id: string;
  title: string;
  completed_at?: string;
  date?: string;
}

const STORAGE_KEY = "timeline-items";
const DEFAULT_ITEMS: TimelineItem[] = [
  {
    id: "1",
    title: "Completed React Timeline Project",
    date: new Date("2024-01-15"),
  },
  {
    id: "2",
    title: "Finished Advanced TypeScript Course",
    date: new Date("2024-01-20"),
  },
  {
    id: "3",
    title: "Deployed Personal Portfolio",
    date: new Date("2024-01-25"),
  },
];

const pocketBaseUrl = import.meta.env.VITE_POCKETBASE_URL?.replace(/\/+$/, "");
const collectionName = import.meta.env.VITE_POCKETBASE_COLLECTION || "tasks";

const toPocketBaseRecord = (item: TimelineItem) => ({
  title: item.title,
  completed_at: item.date.toISOString(),
});

const fromPocketBaseRecord = (record: PocketBaseRecord): TimelineItem => ({
  id: record.id,
  title: record.title,
  date: new Date(record.completed_at || record.date || new Date().toISOString()),
});

const apiUrl = (path: string) => {
  if (!pocketBaseUrl) throw new Error("VITE_POCKETBASE_URL is not configured");
  return `${pocketBaseUrl}/api/collections/${collectionName}/records${path}`;
};

const request = async <T>(url: string, options?: RequestInit): Promise<T> => {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText);
    throw new Error(`Storage request failed (${response.status}): ${message}`);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
};

const loadLocalItems = (): TimelineItem[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return parsed.map((item: { id: string; title: string; date: string }) => ({
        ...item,
        date: new Date(item.date),
      }));
    }
  } catch (error) {
    console.warn("Failed to parse stored timeline items:", error);
  }

  return DEFAULT_ITEMS;
};

const saveLocalItems = (items: TimelineItem[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
};

export const isPocketBaseConfigured = Boolean(pocketBaseUrl);

export const timelineStorage = {
  async list(): Promise<TimelineItem[]> {
    if (!pocketBaseUrl) return loadLocalItems();

    const result = await request<{ items: PocketBaseRecord[] }>(
      apiUrl("?perPage=500&sort=-completed_at"),
    );
    return result.items.map(fromPocketBaseRecord);
  },

  async create(title: string): Promise<TimelineItem> {
    const item: TimelineItem = {
      id: crypto.randomUUID(),
      title,
      date: new Date(),
    };

    if (!pocketBaseUrl) {
      const items = [item, ...loadLocalItems()];
      saveLocalItems(items);
      return item;
    }

    const record = await request<PocketBaseRecord>(apiUrl(""), {
      method: "POST",
      body: JSON.stringify(toPocketBaseRecord(item)),
    });
    return fromPocketBaseRecord(record);
  },

  async updateDate(id: string, date: Date): Promise<TimelineItem> {
    if (!pocketBaseUrl) {
      const items = loadLocalItems().map((item) =>
        item.id === id ? { ...item, date } : item,
      );
      saveLocalItems(items);
      const updated = items.find((item) => item.id === id);
      if (!updated) throw new Error("Task not found");
      return updated;
    }

    const record = await request<PocketBaseRecord>(apiUrl(`/${id}`), {
      method: "PATCH",
      body: JSON.stringify({ completed_at: date.toISOString() }),
    });
    return fromPocketBaseRecord(record);
  },

  async delete(id: string): Promise<void> {
    if (!pocketBaseUrl) {
      saveLocalItems(loadLocalItems().filter((item) => item.id !== id));
      return;
    }

    await request<void>(apiUrl(`/${id}`), { method: "DELETE" });
  },

  async import(itemsToImport: TimelineItem[]): Promise<TimelineItem[]> {
    if (!pocketBaseUrl) {
      const current = loadLocalItems();
      const merged = [...itemsToImport, ...current];
      saveLocalItems(merged);
      return itemsToImport;
    }

    const created = await Promise.all(
      itemsToImport.map(async (item) => {
        const record = await request<PocketBaseRecord>(apiUrl(""), {
          method: "POST",
          body: JSON.stringify(toPocketBaseRecord(item)),
        });
        return fromPocketBaseRecord(record);
      }),
    );
    return created;
  },
};
