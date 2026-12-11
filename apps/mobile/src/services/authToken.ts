import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const KEY = "pickleball.auth.token";
let memoryToken: string | null = null;

export async function getAuthToken(): Promise<string | null> {
  if (memoryToken) return memoryToken;
  if (Platform.OS === "web") {
    memoryToken = typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
  } else {
    memoryToken = await SecureStore.getItemAsync(KEY);
  }
  return memoryToken;
}

export async function setAuthToken(token: string): Promise<void> {
  memoryToken = token;
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.setItem(KEY, token);
  } else {
    await SecureStore.setItemAsync(KEY, token);
  }
}

export async function clearAuthToken(): Promise<void> {
  memoryToken = null;
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.removeItem(KEY);
  } else {
    await SecureStore.deleteItemAsync(KEY);
  }
}
