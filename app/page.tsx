"use client";

import { useState, useEffect } from "react";
import { JournalEntry } from "@/types/journal";
import { getAllEntries, saveEntry, getEntry, generateId } from "@/lib/storage";

type ViewState = 'writing' | 'reflecting' | 'answering' | 'completed' | 'viewing';

export default function Home() {
  const [currentEntry, setCurrentEntry] = useState<JournalEntry | null>(null);
  const [viewState, setViewState] = useState<ViewState>('writing');
  const [entryText, setEntryText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<string[]>(["", ""]);
  const [pastEntries, setPastEntries] = useState<JournalEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [viewingEntryId, setViewingEntryId] = useState<string | null>(null);

  // Load past entries on mount
  useEffect(() => {
    const entries = getAllEntries();
    setPastEntries(entries.sort((a, b) => b.timestamp - a.timestamp));
  }, []);

  const handleDone = async () => {
    if (!entryText.trim()) return;

    setLoading(true);
    setError(null);

    const newEntry: JournalEntry = {
      id: generateId(),
      timestamp: Date.now(),
      originalEntry: entryText.trim(),
      aiReflection: "",
      aiQuestions: [],
      userAnswers: [],
      finalSummary: "",
      status: 'draft',
    };

    try {
      // Save draft entry
      saveEntry(newEntry);
      setCurrentEntry(newEntry);

      // Call API for reflection
      const response = await fetch('/api/reflect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entry: entryText.trim() }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to get reflection');
      }

      const data = await response.json();

      const updatedEntry: JournalEntry = {
        ...newEntry,
        aiReflection: data.reflection,
        aiQuestions: data.questions,
        status: 'reflection-received',
      };

      saveEntry(updatedEntry);
      setCurrentEntry(updatedEntry);
      setViewState('answering');
    } catch (err: any) {
      setError(err.message || 'Failed to get reflection. Please try again.');
      // Entry is already saved, user can retry
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswers = async () => {
    if (!currentEntry || answers.some(a => !a.trim())) {
      setError('Please answer both questions');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entry: currentEntry.originalEntry,
          questions: currentEntry.aiQuestions,
          answers: answers.map(a => a.trim()),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to get summary');
      }

      const data = await response.json();

      const completedEntry: JournalEntry = {
        ...currentEntry,
        userAnswers: answers.map(a => a.trim()),
        finalSummary: data.summary,
        status: 'completed',
      };

      saveEntry(completedEntry);
      setCurrentEntry(completedEntry);
      setViewState('completed');
      
      // Refresh past entries
      const entries = getAllEntries();
      setPastEntries(entries.sort((a, b) => b.timestamp - a.timestamp));
    } catch (err: any) {
      setError(err.message || 'Failed to get summary. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartNew = () => {
    setCurrentEntry(null);
    setEntryText("");
    setAnswers(["", ""]);
    setViewState('writing');
    setError(null);
  };

  const handleViewEntry = (id: string) => {
    const entry = getEntry(id);
    if (entry) {
      setCurrentEntry(entry);
      setViewingEntryId(id);
      setViewState('viewing');
      setShowHistory(false);
    }
  };

  const handleRetry = () => {
    if (currentEntry && currentEntry.status === 'draft') {
      handleDone();
    } else if (currentEntry && currentEntry.status === 'reflection-received') {
      handleSubmitAnswers();
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (viewState === 'viewing' && currentEntry) {
    return (
      <main className="min-h-screen bg-[#faf9f6] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-2xl space-y-6">
          <div className="flex justify-between items-center">
            <button
              onClick={() => {
                setViewState('writing');
                setCurrentEntry(null);
                setViewingEntryId(null);
              }}
              className="text-gray-600 hover:text-gray-800 transition-colors"
            >
              ← Back
            </button>
            <span className="text-sm text-gray-500">{formatDate(currentEntry.timestamp)}</span>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-6">
            <div>
              <h2 className="text-sm font-medium text-gray-500 mb-2">Your Entry</h2>
              <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{currentEntry.originalEntry}</p>
            </div>

            {currentEntry.aiReflection && (
              <div>
                <h2 className="text-sm font-medium text-gray-500 mb-2">Reflection</h2>
                <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{currentEntry.aiReflection}</p>
              </div>
            )}

            {currentEntry.aiQuestions.length > 0 && (
              <div>
                <h2 className="text-sm font-medium text-gray-500 mb-2">Questions</h2>
                <ol className="list-decimal list-inside space-y-2">
                  {currentEntry.aiQuestions.map((q, i) => (
                    <li key={i} className="text-gray-800 leading-relaxed">{q}</li>
                  ))}
                </ol>
              </div>
            )}

            {currentEntry.userAnswers.length > 0 && (
              <div>
                <h2 className="text-sm font-medium text-gray-500 mb-2">Your Answers</h2>
                <ol className="list-decimal list-inside space-y-3">
                  {currentEntry.userAnswers.map((a, i) => (
                    <li key={i} className="text-gray-800 leading-relaxed whitespace-pre-wrap">{a}</li>
                  ))}
                </ol>
              </div>
            )}

            {currentEntry.finalSummary && (
              <div>
                <h2 className="text-sm font-medium text-gray-500 mb-2">Final Summary</h2>
                <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{currentEntry.finalSummary}</p>
              </div>
            )}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl">
        {/* History Button */}
        {pastEntries.length > 0 && viewState === 'writing' && (
          <div className="mb-4 flex justify-end">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="text-sm text-gray-600 hover:text-gray-800 transition-colors"
            >
              {showHistory ? 'Hide' : 'View'} Past Entries ({pastEntries.length})
            </button>
          </div>
        )}

        {/* History Dropdown */}
        {showHistory && pastEntries.length > 0 && (
          <div className="mb-6 bg-white border border-gray-200 rounded-lg shadow-sm max-h-64 overflow-y-auto">
            {pastEntries.map((entry) => (
              <button
                key={entry.id}
                onClick={() => handleViewEntry(entry.id)}
                className="w-full text-left p-4 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0"
              >
                <div className="text-sm text-gray-500 mb-1">{formatDate(entry.timestamp)}</div>
                <div className="text-gray-800 text-sm line-clamp-2">
                  {entry.originalEntry.length > 100 
                    ? entry.originalEntry.substring(0, 100) + '...' 
                    : entry.originalEntry}
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
            <div className="flex justify-between items-start">
              <span>{error}</span>
              <div className="flex gap-2 ml-4">
                <button
                  onClick={handleRetry}
                  className="text-red-600 hover:text-red-800 underline"
                >
                  Retry
                </button>
                <button
                  onClick={() => setError(null)}
                  className="text-red-600 hover:text-red-800"
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-6">
          {viewState === 'writing' && (
            <>
              <textarea
                value={entryText}
                onChange={(e) => setEntryText(e.target.value)}
                placeholder="Write your thoughts here..."
                disabled={loading}
                className="w-full min-h-[400px] p-6 text-lg leading-relaxed bg-white border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-gray-300 focus:border-transparent text-gray-800 placeholder:text-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
              />
              {entryText.trim().length > 0 && (
                <div className="flex justify-center">
                  <button
                    onClick={handleDone}
                    disabled={loading}
                    className="px-8 py-3 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? 'Processing...' : 'Done'}
                  </button>
                </div>
              )}
            </>
          )}

          {viewState === 'answering' && currentEntry && (
            <>
              <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-6">
                <div>
                  <h2 className="text-sm font-medium text-gray-500 mb-2">Your Entry</h2>
                  <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{currentEntry.originalEntry}</p>
                </div>

                <div>
                  <h2 className="text-sm font-medium text-gray-500 mb-2">Reflection</h2>
                  <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{currentEntry.aiReflection}</p>
                </div>

                <div>
                  <h2 className="text-sm font-medium text-gray-500 mb-3">Questions</h2>
                  <div className="space-y-4">
                    {currentEntry.aiQuestions.map((question, index) => (
                      <div key={index}>
                        <label className="block text-sm text-gray-700 mb-2">
                          {index + 1}. {question}
                        </label>
                        <textarea
                          value={answers[index] || ''}
                          onChange={(e) => {
                            const newAnswers = [...answers];
                            newAnswers[index] = e.target.value;
                            setAnswers(newAnswers);
                          }}
                          placeholder="Your answer..."
                          disabled={loading}
                          className="w-full min-h-[100px] p-4 text-base leading-relaxed bg-gray-50 border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-gray-300 focus:border-transparent text-gray-800 placeholder:text-gray-400 disabled:opacity-50"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-center">
                <button
                  onClick={handleSubmitAnswers}
                  disabled={loading || answers.some(a => !a.trim())}
                  className="px-8 py-3 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Processing...' : 'Submit Answers'}
                </button>
              </div>
            </>
          )}

          {viewState === 'completed' && currentEntry && (
            <>
              <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-6">
                <div>
                  <h2 className="text-sm font-medium text-gray-500 mb-2">Your Entry</h2>
                  <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{currentEntry.originalEntry}</p>
                </div>

                <div>
                  <h2 className="text-sm font-medium text-gray-500 mb-2">Reflection</h2>
                  <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{currentEntry.aiReflection}</p>
                </div>

                <div>
                  <h2 className="text-sm font-medium text-gray-500 mb-2">Questions & Answers</h2>
                  <div className="space-y-3">
                    {currentEntry.aiQuestions.map((q, i) => (
                      <div key={i}>
                        <p className="text-gray-800 font-medium mb-1">{i + 1}. {q}</p>
                        <p className="text-gray-600 ml-4 whitespace-pre-wrap">{currentEntry.userAnswers[i]}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h2 className="text-sm font-medium text-gray-500 mb-2">Final Summary</h2>
                  <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{currentEntry.finalSummary}</p>
                </div>
              </div>

              <div className="flex justify-center">
                <button
                  onClick={handleStartNew}
                  className="px-8 py-3 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
                >
                  Start New Entry
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
