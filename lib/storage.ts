import { JournalEntry } from '@/types/journal';

const STORAGE_KEY = 'journal-entries';

export function getAllEntries(): JournalEntry[] {
  if (typeof window === 'undefined') return [];
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    return JSON.parse(stored);
  } catch (error) {
    console.error('Error reading from localStorage:', error);
    return [];
  }
}

export function saveEntry(entry: JournalEntry): void {
  if (typeof window === 'undefined') return;
  
  try {
    const entries = getAllEntries();
    const existingIndex = entries.findIndex(e => e.id === entry.id);
    
    if (existingIndex >= 0) {
      entries[existingIndex] = entry;
    } else {
      entries.push(entry);
    }
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (error) {
    console.error('Error saving to localStorage:', error);
    // Handle quota exceeded error
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      alert('Storage limit reached. Please clear some entries.');
    }
  }
}

export function getEntry(id: string): JournalEntry | null {
  const entries = getAllEntries();
  return entries.find(e => e.id === id) || null;
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}



