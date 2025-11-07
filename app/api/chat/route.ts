import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { getOrCreateAssistant } from '@/lib/assistant';
import { getJob } from '@/lib/jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface ChatRequestBody {
  message: string;
  jobId: string;
  threadId?: string; // Optional existing thread ID for conversation continuity
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as ChatRequestBody;
    const { message, jobId, threadId } = body;

    if (!message || !jobId) {
      return NextResponse.json(
        { error: 'Message and jobId are required' },
        { status: 400 }
      );
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'OpenAI API key not configured' },
        { status: 500 }
      );
    }

    const openai = new OpenAI({ apiKey });

    // Get job to retrieve vectorStoreId
    const job = await getJob(jobId);
    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    if (!job.vectorStoreId) {
      return NextResponse.json(
        { error: 'Analysis file not yet available. Please wait for analysis to complete.' },
        { status: 400 }
      );
    }

    // Get or create Lucky assistant
    const assistantId = await getOrCreateAssistant(apiKey);

    // Create or use existing thread
    let currentThreadId = threadId;
    if (!currentThreadId) {
      const thread = await openai.beta.threads.create({
        tool_resources: {
          file_search: {
            vector_store_ids: [job.vectorStoreId]
          }
        }
      });
      currentThreadId = thread.id;
      console.log('[Chat] Created new thread:', currentThreadId);
    } else {
      // Update thread with vector store if needed
      await openai.beta.threads.update(currentThreadId, {
        tool_resources: {
          file_search: {
            vector_store_ids: [job.vectorStoreId]
          }
        }
      });
      console.log('[Chat] Using existing thread:', currentThreadId);
    }

    // Add user message to thread
    await openai.beta.threads.messages.create(currentThreadId, {
      role: 'user',
      content: message,
    });

    // Create and poll run
    const run = await openai.beta.threads.runs.createAndPoll(
      currentThreadId,
      {
        assistant_id: assistantId,
      },
      { pollIntervalMs: 500 }
    );

    if (run.status === 'completed') {
      // Get messages from thread
      const messages = await openai.beta.threads.messages.list(currentThreadId, {
        order: 'desc',
        limit: 1
      });

      const lastMessage = messages.data[0];
      if (lastMessage && lastMessage.role === 'assistant') {
        // Extract text content
        const textContent = lastMessage.content
          .filter(c => c.type === 'text')
          .map(c => ('text' in c ? c.text.value : ''))
          .join('\n\n');

        return NextResponse.json({
          response: textContent,
          threadId: currentThreadId,
          success: true
        });
      }
    }

    // Handle other run statuses
    if (run.status === 'failed' || run.status === 'cancelled' || run.status === 'expired') {
      console.error('[Chat] Run failed:', run.status, run.last_error);
      return NextResponse.json(
        { error: `Assistant run ${run.status}: ${run.last_error?.message || 'Unknown error'}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'Could not get response from assistant' },
      { status: 500 }
    );
  } catch (error: any) {
    console.error('[Chat API] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process chat message' },
      { status: 500 }
    );
  }
}
