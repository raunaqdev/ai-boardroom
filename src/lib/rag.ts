// @ts-ignore
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { embedMany } from 'ai';
import { openai } from '@ai-sdk/openai';

export interface Chunk {
  content: string;
  embedding?: number[];
  metadata?: any;
}

export async function parsePDF(buffer: Buffer): Promise<string> {
  try {
    console.log('Starting PDF parsing with pdfjs-dist...');

    // Convert Buffer to Uint8Array
    const data = new Uint8Array(buffer);

    // Load the document
    const loadingTask = pdfjsLib.getDocument({
      data,
      useSystemFonts: true,
      disableFontFace: true,
    });

    const doc = await loadingTask.promise;
    console.log(`PDF loaded. Pages: ${doc.numPages}`);

    let fullText = '';

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      fullText += pageText + '\n';
    }

    console.log('PDF parsing complete. Text length:', fullText.length);
    return fullText;
  } catch (error) {
    console.error('Error parsing PDF:', error);
    if (error instanceof Error) {
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
    }
    throw new Error('Failed to parse PDF: ' + (error instanceof Error ? error.message : String(error)));
  }
}

export function chunkText(text: string, chunkSize: number = 1000, overlap: number = 200): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    const end = start + chunkSize;
    let chunk = text.slice(start, end);

    // Try to break at a newline or period to be cleaner
    const lastNewline = chunk.lastIndexOf('\n');
    const lastPeriod = chunk.lastIndexOf('.');

    let breakPoint = Math.max(lastNewline, lastPeriod);

    if (breakPoint > -1 && breakPoint > chunkSize * 0.5) {
      chunk = chunk.slice(0, breakPoint + 1);
      start += breakPoint + 1;
    } else {
      start += chunkSize - overlap;
    }

    chunks.push(chunk.trim());
  }

  return chunks;
}

export async function generateEmbeddings(chunks: string[]): Promise<Chunk[]> {
  const { embeddings } = await embedMany({
    model: openai.embedding('text-embedding-3-small'),
    values: chunks,
  });

  return chunks.map((content, i) => ({
    content,
    embedding: embeddings[i],
  }));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  return dotProduct / (magnitudeA * magnitudeB);
}

export function findRelevantChunks(queryEmbedding: number[], chunks: Chunk[], topK: number = 5): Chunk[] {
  return chunks
    .map(chunk => ({
      ...chunk,
      similarity: cosineSimilarity(queryEmbedding, chunk.embedding!),
    }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);
}
