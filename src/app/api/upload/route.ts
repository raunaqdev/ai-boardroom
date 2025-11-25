import { NextRequest, NextResponse } from 'next/server';
import { parsePDF, chunkText, generateEmbeddings } from '@/lib/rag';

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const file = formData.get('file') as File;

        if (!file) {
            return NextResponse.json({ error: 'No file provided' }, { status: 400 });
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        console.log('File received, parsing PDF...');
        const text = await parsePDF(buffer);
        console.log('PDF parsed, chunking text...');
        const chunks = chunkText(text);
        console.log(`Text chunked into ${chunks.length} chunks. Generating embeddings...`);

        // Generate embeddings
        // Note: This might take a while for large files. 
        // For MVP, we'll do it synchronously.
        const chunksWithEmbeddings = await generateEmbeddings(chunks);
        console.log('Embeddings generated, returning response.');

        return NextResponse.json({ chunks: chunksWithEmbeddings });
    } catch (error) {
        console.error('Upload error:', error);
        return NextResponse.json({ error: 'Failed to process file' }, { status: 500 });
    }
}
