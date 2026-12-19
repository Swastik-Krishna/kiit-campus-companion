import AsyncStorage from '@react-native-async-storage/async-storage';

export const StorageService = {
  async read(key: string): Promise<unknown> {
    const value = await AsyncStorage.getItem(key);
    return value === null ? null : JSON.parse(value);
  },

  async readPrefix(prefix: string): Promise<unknown[]> {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(prefix));
    if (!keys.length) return [];
    const entries = await AsyncStorage.multiGet(keys);

    // A record may have been removed between listing its key and reading it.
    return entries.flatMap(([, value]) => value === null ? [] : [JSON.parse(value)]);
  },

  async write(key: string, value: unknown): Promise<void> {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  },

  async remove(key: string): Promise<void> {
    await AsyncStorage.removeItem(key);
  },
};
