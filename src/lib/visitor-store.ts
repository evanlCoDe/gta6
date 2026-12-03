type VisitorStore = {
  count: number;
  online: number;
  visitors: Set<string>;
};

const globalForVisitors = globalThis as unknown as {
  __gtgtaVisitorStore?: VisitorStore;
};

export function getVisitorStore(): VisitorStore {
  if (!globalForVisitors.__gtgtaVisitorStore) {
    globalForVisitors.__gtgtaVisitorStore = {
      count: 0,
      online: 0,
      visitors: new Set(),
    };
  }

  return globalForVisitors.__gtgtaVisitorStore;
}
