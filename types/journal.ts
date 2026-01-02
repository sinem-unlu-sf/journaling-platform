export interface JournalEntry {
  id: string;
  timestamp: number;
  originalEntry: string;
  aiReflection: string;
  aiQuestions: string[];
  userAnswers: string[];
  finalSummary: string;
  status: 'draft' | 'reflection-received' | 'completed';
}



