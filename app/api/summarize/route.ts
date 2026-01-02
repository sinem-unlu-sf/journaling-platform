import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

export async function POST(request: NextRequest) {
  try {
    const { entry, questions, answers } = await request.json();

    if (!entry || !questions || !answers) {
      return NextResponse.json(
        { error: 'Entry, questions, and answers are required' },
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

    const prompt = `You are concluding a journaling session. The user has reflected on their experience and answered your follow-up questions.

Original Entry: ${entry}

Your Questions:
1. ${questions[0]}
2. ${questions[1]}

User's Answers:
1. ${answers[0]}
2. ${answers[1]}

Provide a final, synthesizing reflection that:
- Acknowledges their deeper exploration
- Highlights insights or patterns you notice
- Offers encouraging closure

Tone: Supportive, affirming, gently analytical
Length: 1-2 paragraphs`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a thoughtful journaling companion. Provide supportive, synthesizing reflections.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
    });

    const summary = completion.choices[0]?.message?.content?.trim() || '';

    if (!summary) {
      return NextResponse.json(
        { error: 'Failed to generate summary' },
        { status: 500 }
      );
    }

    return NextResponse.json({ summary });
  } catch (error: any) {
    console.error('Error calling OpenAI API:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate summary' },
      { status: 500 }
    );
  }
}

