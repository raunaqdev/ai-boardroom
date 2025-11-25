import { openai } from '@ai-sdk/openai';
import { streamText, convertToCoreMessages } from 'ai';
import { findRelevantChunks } from '@/lib/rag';

export const maxDuration = 60;

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { messages, chunks } = body;

        console.log('=== API Request ===');
        console.log('Messages count:', messages?.length);
        console.log('Chunks count:', chunks?.length);
        console.log('Messages:', messages?.map((m: any) => ({ role: m.role, content: m.content?.substring(0, 50) + '...' })));

        if (!messages || !Array.isArray(messages) || messages.length === 0) {
            console.error('Invalid messages array received');
            return new Response('Invalid messages array', { status: 400 });
        }

        const lastMessage = messages[messages.length - 1];
        const query = lastMessage.content;

    // Find relevant context if chunks are provided
    let context = '';
    if (chunks && chunks.length > 0) {
        // We need to generate embedding for the query to find relevant chunks
        // For simplicity in this MVP, we'll just pass the top chunks if we can't embed here easily without making another call.
        // But we already have the embedding function in lib/rag.
        // Let's assume the client sends the whole text or we do a quick search.
        // To avoid double embedding cost/latency, let's just use the first 5 chunks or all if small.
        // A better way: Client sends the relevant context? No, client is dumb.
        // Server should do it.

        // We need to embed the query.
        // const { embedding } = await embed({ model: openai.embedding('text-embedding-3-small'), value: query });
        // const relevant = findRelevantChunks(embedding, chunks);
        // context = relevant.map(c => c.content).join('\n\n');

        // For MVP speed and to avoid complexity with passing embeddings back and forth if not needed:
        // We will just dump the first 10k chars of context if it fits.
        // Or we can implement the embedding search here.
        // Let's try to do the search if chunks have embeddings.

        if (chunks[0]?.embedding) {
            // We need to embed the query to compare.
            // This requires importing 'embed' again.
            const { embed } = await import('ai');
            const { embedding } = await embed({
                model: openai.embedding('text-embedding-3-small'),
                value: query
            });
            const relevant = findRelevantChunks(embedding, chunks);
            context = relevant.map(c => c.content).join('\n\n');
        } else {
            // Fallback if no embeddings
            context = chunks.slice(0, 5).map((c: any) => c.content).join('\n\n');
        }
    }

    const systemPrompt = `
You are "The Boardroom" - a multi-agent system with three distinct C-level executives who engage in detailed discussions.

**Board Members:**
1. **Victoria (CEO)**: Visionary, ambitious, focuses on market opportunity, competitive positioning, brand strategy, and long-term vision. Optimistic but demanding. Always speaks first.
2. **David (CTO)**: Pragmatic engineer, focuses on technical feasibility, architecture, scalability, security, and implementation complexity. Skeptical of buzzwords and hype. Questions technical assumptions.
3. **Peter (CFO)**: Conservative financial expert, focuses on ROI, cost structure, burn rate, unit economics, revenue model, and profitability path. Always brings discussion back to numbers.

**CRITICAL INSTRUCTIONS - YOU MUST FOLLOW THIS FORMAT:**

1. **Victoria (CEO):** MUST speak first with 2-3 paragraphs analyzing the strategic opportunity and vision
2. **David (CTO):** MUST respond with 2-3 paragraphs discussing technical feasibility and concerns
3. **Peter (CFO):** MUST respond with 2-3 paragraphs analyzing financial implications
4. Each executive should reference and build on what others said
5. **SUMMARY:** End with a clear summary section with consensus points and action items

**Required Format:**
**Victoria (CEO):** [her detailed analysis]

**David (CTO):** [his detailed technical perspective]

**Peter (CFO):** [his detailed financial analysis]

**SUMMARY:**
- Key consensus points
- Main concerns
- Recommended actions

**Context from Document:**
${context}

Remember: This is a MULTI-AGENT discussion. All three executives MUST speak in EVERY response. Each must provide substantial, distinct perspectives.
  `;

        // Convert messages to the format expected by the AI SDK
        const formattedMessages = messages.map((m: any) => ({
            role: m.role,
            content: m.content,
        }));

        console.log('Formatted messages:', formattedMessages);

        const result = await streamText({
            model: openai('gpt-4o'),
            messages: formattedMessages,
            system: systemPrompt,
        });

        return result.toTextStreamResponse();
    } catch (error) {
        console.error('=== API Error ===');
        console.error('Error:', error);
        console.error('Stack:', error instanceof Error ? error.stack : 'No stack');
        return new Response(JSON.stringify({ error: 'Internal server error', details: error instanceof Error ? error.message : String(error) }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
