import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

export async function POST(request: NextRequest) {
  try {
    const { entry } = await request.json();

    if (!entry || typeof entry !== 'string' || entry.trim().length === 0) {
      return NextResponse.json(
        { error: 'Entry is required' },
        { status: 400 }
      );
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: 'OpenAI API key not configured' },
        { status: 500 }
      );
    }

    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    const prompt = `You are a supportive yet intellectually curious journaling companion. 
The user has just completed a journal entry. Your role is to:

1. Provide a thoughtful, empathetic reflection on their entry that validates their experience while offering analytical insights
2. Generate exactly 2 questions that will help them explore their thoughts more deeply

Tone: Warm, supportive, thought-provoking, non-judgmental

Journal Entry:
${entry}

Respond with:
- A reflection (2-3 paragraphs)
- Two probing questions

Format your response as follows:
REFLECTION:
[Your reflection here]

QUESTIONS:
1. [First question]
2. [Second question]`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a thoughtful journaling companion. Always respond in the exact format requested.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
    });

    const responseText = completion.choices[0]?.message?.content || '';
    
    // Parse the response
    const reflectionMatch = responseText.match(/REFLECTION:\s*([\s\S]*?)(?=QUESTIONS:|$)/i);
    const questionsMatch = responseText.match(/QUESTIONS:\s*([\s\S]*)/i);
    
    let reflection = '';
    let questions: string[] = [];
    
    if (reflectionMatch) {
      reflection = reflectionMatch[1].trim();
    } else {
      // Fallback: try to extract reflection before "QUESTIONS:"
      const parts = responseText.split(/QUESTIONS?:/i);
      reflection = parts[0].trim();
    }
    
    if (questionsMatch) {
      const questionsText = questionsMatch[1].trim();
      // Extract numbered questions
      const questionLines = questionsText.split(/\n/).filter(line => {
        const trimmed = line.trim();
        return trimmed.match(/^\d+[\.)]?\s+/) || trimmed.length > 0;
      });
      
      questions = questionLines
        .map(line => line.replace(/^\d+[\.)]?\s+/, '').trim())
        .filter(q => q.length > 0)
        .slice(0, 2); // Ensure exactly 2 questions
      
      // If we didn't get 2 questions from numbered list, try splitting by newlines
      if (questions.length !== 2) {
        const allLines = questionsText.split(/\n/).map(l => l.trim()).filter(l => l.length > 0);
        questions = allLines.slice(0, 2);
      }
    }
    
    // Fallback: if parsing failed, use the whole response as reflection and generate generic questions
    if (!reflection || questions.length !== 2) {
      reflection = responseText.trim();
      questions = [
        'What emotions are you experiencing as you reflect on this?',
        'What would you like to explore further about this experience?'
      ];
    }

    return NextResponse.json({
      reflection,
      questions: questions.slice(0, 2), // Ensure exactly 2 questions
    });
  } catch (error: any) {
    console.error('Error calling OpenAI API:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate reflection' },
      { status: 500 }
    );
  }
}

