"use client";

import { useSyncExternalStore } from "react";

const DEVICE_KEY = "pani_aya_device_id";
const CONFIRMED_KEY = "pani_aya_confirmed";
const CONFIRMED_EVENT = "pani-aya-confirmed";

let memoryDeviceId: string | null = null;
let memoryConfirmed: string[] | null = null;

function randomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** Anonymous random device UUID kept only in this browser's localStorage. */
export function getDeviceId(): string {
  if (typeof window === "undefined") return randomId();
  try {
    const existing = window.localStorage.getItem(DEVICE_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) return existing;
    const fresh = randomId();
    window.localStorage.setItem(DEVICE_KEY, fresh);
    return fresh;
  } catch {
    if (!memoryDeviceId) memoryDeviceId = randomId();
    return memoryDeviceId;
  }
}

function parseConfirmed(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function getConfirmedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return parseConfirmed(window.localStorage.getItem(CONFIRMED_KEY));
  } catch {
    return memoryConfirmed ?? [];
  }
}

export function addConfirmedId(id: string): void {
  const next = Array.from(new Set([...getConfirmedIds(), id]));
  let stored = false;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONFIRMED_KEY, JSON.stringify(next));
      stored = true;
    } catch {
      // fall through to memory
    }
  }
  if (!stored) memoryConfirmed = next;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CONFIRMED_EVENT));
}

const noopSubscribe = () => () => {};

/**
 * Hydration-safe device id hook. Returns "" during SSR/first hydration pass and
 * the persisted anonymous UUID on the client (via useSyncExternalStore).
 */
export function useDeviceId(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () => getDeviceId(),
    () => "",
  );
}

const EMPTY_IDS: string[] = [];
let cachedRaw: string | null | undefined = undefined;
let cachedIds: string[] = EMPTY_IDS;

function readConfirmedRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(CONFIRMED_KEY);
  } catch {
    return memoryConfirmed ? JSON.stringify(memoryConfirmed) : null;
  }
}

function getConfirmedSnapshot(): string[] {
  const raw = readConfirmedRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedIds = parseConfirmed(raw);
  }
  return cachedIds;
}

function subscribeConfirmed(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CONFIRMED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONFIRMED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Reactive list of report ids this browser has already confirmed. */
export function useConfirmedIds(): string[] {
  return useSyncExternalStore(subscribeConfirmed, getConfirmedSnapshot, () => EMPTY_IDS);
}
