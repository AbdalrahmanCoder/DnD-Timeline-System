import type { WorldProject } from '../types';
import { createDemoWorld } from '../data/demoWorld';

const STORAGE_KEY = 'otto.chronicle.world.v1';

export function loadWorldFromStorage(): WorldProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoWorld();
    const parsed = JSON.parse(raw) as WorldProject;
    if (
      parsed &&
      typeof parsed.name === 'string' &&
      Array.isArray(parsed.tags) &&
      Array.isArray(parsed.events) &&
      parsed.calendar &&
      Array.isArray(parsed.calendar.eras)
    ) {
      return parsed;
    }
  } catch {
    // Fall back to demo world if stored JSON is corrupted
  }
  return createDemoWorld();
}

export function saveWorldToStorage(world: WorldProject): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(world));
  } catch {
    // Ignore storage quota issues silently
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'chronicle'
  );
}
