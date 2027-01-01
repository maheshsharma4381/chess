// PROTOTYPE only: the pretend server's rows live in memory, so every visit starts clean and nothing is kept on the device.
const m = new Map<string, string>();
export const protoStore: Storage = {
  getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; }
};
