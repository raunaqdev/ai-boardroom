# The Boardroom — Document-Grounded Multi-Persona AI Analysis

A web app that lets you upload a PDF (a pitch deck, business plan, proposal — anything text-based) and get it analyzed by three simulated C-level executives — a CEO, a CTO, and a CFO — who each respond from their own perspective, reference each other's points, and end with a consensus summary. Under the hood it's a document RAG (Retrieval-Augmented Generation) pipeline feeding a single, carefully engineered LLM prompt.

**Live logic, not a mockup**: the personas aren't scripted — they're generated per-document, per-question, grounded in the actual text you upload.

## At a glance

| | |
|---|---|
| **What** | Upload a PDF, ask a question, get a CEO, a CTO and a CFO answer in turn, then a consensus summary |
| **Retrieval** | 1,000-character chunks with 200 overlapping; top 5 by cosine similarity, in memory |
| **Models** | `gpt-4o` for chat, `text-embedding-3-small` for embeddings (Vercel AI SDK) |
| **Cost per turn** | One LLM call, streamed |
| **My part** | Agent orchestration: the multi-persona system prompt, streaming response handling and the retrieval-to-prompt wiring |

## What it does, concretely

1. You upload a PDF.
2. The server extracts its text, splits it into overlapping chunks, and generates an embedding vector for each chunk.
3. You ask a question ("Should we raise a Series A?", "What are the risks here?").
4. The server embeds your question, does a similarity search against the document's chunks, and pulls the most relevant passages.
5. Those passages get inserted into a system prompt that instructs GPT-4o to answer *as three distinct executives in sequence*, each building on the others, ending in a bullet-point summary of consensus and action items.
6. The response streams back into a chat UI that visually separates each executive's turn.

## Tech stack

| Layer | Tool |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| LLM | OpenAI `gpt-4o` via the [Vercel AI SDK](https://sdk.vercel.ai/) (`ai`, `@ai-sdk/openai`, `@ai-sdk/react`) |
| Embeddings | OpenAI `text-embedding-3-small` |
| PDF parsing | `pdfjs-dist` (Mozilla's PDF.js, run server-side) |
| Retrieval | Custom in-memory cosine-similarity search (no external vector DB) |
| UI | Tailwind CSS + shadcn/ui (Radix primitives) |

## Architecture

```
                         UPLOAD FLOW
   ┌──────────┐     ┌──────────────┐     ┌───────────────┐     ┌────────────────────┐
   │  PDF     │ --> │  pdfjs-dist  │ --> │  chunkText()   │ --> │  embedMany()        │
   │  upload  │     │  extract text│     │  1000 chars,   │     │  text-embedding-    │
   │          │     │              │     │  200 overlap   │     │  3-small per chunk  │
   └──────────┘     └──────────────┘     └───────────────┘     └──────────┬──────────┘
                                                                            │
                                                        chunks + embeddings │
                                                     returned to the browser▼
                                                     (held in React state —
                                                      the "vector store" for
                                                      this session)

                         CHAT FLOW
   ┌──────────┐     ┌────────────────┐     ┌─────────────────┐     ┌─────────────────────┐
   │  User    │ --> │  embed(query)  │ --> │  cosine sim vs. │ --> │  Top-5 chunks        │
   │  question│     │                │     │  session chunks │     │  inserted into       │
   └──────────┘     └────────────────┘     └─────────────────┘     │  system prompt        │
                                                                     └──────────┬──────────┘
                                                                                ▼
                                                          ┌──────────────────────────────────┐
                                                          │  ONE gpt-4o call, instructed to   │
                                                          │  respond as three personas in     │
                                                          │  sequence:                        │
                                                          │   1. Victoria (CEO) — vision,     │
                                                          │      market, strategy             │
                                                          │   2. David (CTO) — feasibility,   │
                                                          │      architecture, risk           │
                                                          │   3. Peter (CFO) — cost, ROI,      │
                                                          │      unit economics               │
                                                          │  + a SUMMARY block                │
                                                          └──────────────────┬───────────────┘
                                                                             ▼
                                                          Streamed back, parsed client-side by
                                                          persona markers, rendered as separate
                                                          chat bubbles per executive
```

**A deliberate architecture note, in the spirit of understanding how LLMs actually behave**: this is *not* three independent agents with their own memory, tools, or turn-taking logic (the kind of thing you'd build in LangGraph with a proper state graph). It's **one LLM call with a single, heavily-structured system prompt** that asks the model to simulate three personas in one pass. That was a deliberate MVP tradeoff — it's fast and cheap (one API call per turn) but it means the "agents" can't independently decide to skip their turn, ask a clarifying question, or call a tool without the whole prompt being restructured. The natural next step, if this went further, would be to split each persona into its own node in a LangGraph graph with shared state and independent tool access, so each exec could reason and act on its own before a final synthesis step. Recognizing that distinction — and being able to say clearly where the current design's ceiling is — mattered more here than pretending it's more sophisticated than it is.

Similarly, the "vector store" is not Pinecone/Chroma/pgvector — chunk embeddings are computed once at upload time and held in the browser's React state, then re-sent with every chat request for the server to brute-force cosine-search. That's fine at a few dozen chunks; it would not scale to a large document corpus or persist across sessions.

## Who uses it / project context

This was built as a **joint course/portfolio project** with a collaborator (Ansh Mehta) — not a production tool with real users. We split the work: I designed and implemented the **agent orchestration layer** — the multi-persona system prompt (`src/app/api/chat/route.ts`), the streaming response handling, and the retrieval-to-prompt wiring — while my collaborator worked on the RAG pipeline scaffolding and UI. I'm presenting it here specifically as evidence of the orchestration/prompt-engineering work, which is the part I drove.

## One thing that broke during development

The chat UI needed to auto-send an initial "please analyze this document" message the moment a user finished uploading a PDF, so they'd see the board start talking without having to type anything. The Vercel AI SDK's `useChat` hook is documented (in older guides and a lot of tutorials) to expose an `append()` function for exactly this — programmatically injecting a message and triggering a response.

In AI SDK v5, `append` (and `reload`) don't exist on the hook anymore — the API changed between major versions without much fanfare in the docs I was following. The upload flow would silently do nothing: the button would say "Change Document," the "Send" button state was correct, but there was no way to kick off the request programmatically through the hook.

I fixed it by bypassing the hook's built-in message-sending path entirely: on submit, I manually construct the message array, `fetch()` the `/api/chat` route directly, and read the streamed response body myself with a `ReadableStream` reader, decoding chunks and updating state as they arrive (see the submit handler in `src/components/chat-interface.tsx`, specifically the comment `// Manually call the API since reload/append don't exist`). It was a good lesson in not trusting a library's advertised API surface from memory or older docs — checking the actual installed version's type definitions would have caught this in five minutes instead of the hour I spent debugging why nothing happened on upload.

(A secondary issue from the same debugging session: the original PDF parser, `pdf-parse`, was failing silently — returning empty strings instead of erroring — which made the RAG pipeline look "done" while actually feeding empty context into every prompt. Swapping to `pdfjs-dist` fixed extraction, but then Next.js tried to bundle it for the server and threw a worker initialization error; that needed `serverExternalPackages: ['pdfjs-dist']` added to `next.config.ts` to tell Next.js to leave it as a native server dependency instead of bundling it.)

## Local setup

```bash
git clone https://github.com/raunaqdev/ai-boardroom.git
cd ai-boardroom
npm install
```

Create a `.env.local` file with your OpenAI API key:

```
OPENAI_API_KEY=sk-...
```

Then run the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), upload a PDF, and ask the board a question.

## Known limitations

- Single-call persona simulation, not independent multi-agent reasoning (see architecture note above).
- No persistent vector store — embeddings live only in browser memory for the session.
- No conversation memory beyond what's sent in each request's message array.
- No streaming token-level UI polish (structured message deltas) — the client reads raw text chunks.

## Contact

**Raunaq (Ronny) Singh Dev**: [LinkedIn](https://www.linkedin.com/in/ronnysinghdev) · [GitHub](https://github.com/raunaqdev) · [Portfolio](https://raunaqdev.github.io) · raunaq.dev19@gmail.com
