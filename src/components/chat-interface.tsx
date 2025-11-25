'use client';

import { useState, useRef, useEffect } from 'react';
import { useChat } from '@ai-sdk/react';
import { Upload, Send, FileText, User, Bot, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export function ChatInterface() {
    const [file, setFile] = useState<File | null>(null);
    const [chunks, setChunks] = useState<any[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [inputValue, setInputValue] = useState('');
    const scrollRef = useRef<HTMLDivElement>(null);

    const chatHelpers = useChat({
        body: { chunks },
    } as any) as any;

    const { messages, isLoading, setMessages } = chatHelpers;

    useEffect(() => {
        console.log('useChat helpers available:', Object.keys(chatHelpers));
    }, []);

    useEffect(() => {
        // Scroll to bottom when messages change
        if (scrollRef.current) {
            const scrollElement = scrollRef.current.querySelector('[data-radix-scroll-area-viewport]');
            if (scrollElement) {
                scrollElement.scrollTop = scrollElement.scrollHeight;
            } else {
                // Fallback for regular div
                scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
            }
        }
    }, [messages]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const selectedFile = e.target.files[0];
            setFile(selectedFile);
            setIsUploading(true);

            const formData = new FormData();
            formData.append('file', selectedFile);

            try {
                const res = await fetch('/api/upload', {
                    method: 'POST',
                    body: formData,
                });
                const data = await res.json();
                if (data.chunks) {
                    setChunks(data.chunks);
                }
            } catch (error) {
                console.error('Upload failed', error);
            } finally {
                setIsUploading(false);
            }
        }
    };

    return (
        <div className="flex flex-col h-full max-w-5xl mx-auto p-4 md:p-8 gap-6">
            <header className="flex items-center justify-between pb-4 border-b border-white/10">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-amber-200 to-yellow-500 bg-clip-text text-transparent">
                        The Boardroom
                    </h1>
                    <p className="text-muted-foreground">AI Executive Council</p>
                </div>
                <div className="flex items-center gap-4">
                    <Input
                        type="file"
                        accept=".pdf"
                        onChange={handleFileChange}
                        className="hidden"
                        id="file-upload"
                    />
                    <label htmlFor="file-upload">
                        <Button variant="outline" className="cursor-pointer border-amber-500/20 hover:bg-amber-500/10 hover:text-amber-200" asChild>
                            <span>
                                {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                                {file ? 'Change Document' : 'Upload Document'}
                            </span>
                        </Button>
                    </label>
                    {file && (
                        <Badge variant="secondary" className="bg-amber-500/10 text-amber-200 border-amber-500/20">
                            <FileText className="mr-1 h-3 w-3" />
                            {file.name}
                        </Badge>
                    )}
                </div>
            </header>

            <Card className="flex-1 flex flex-col bg-black/40 border-white/10 backdrop-blur-sm overflow-hidden shadow-2xl min-h-0">
                <CardContent className="flex-1 p-0 flex flex-col h-full">
                    <ScrollArea className="flex-1 p-6" ref={scrollRef}>
                        <div className="space-y-8">
                            {messages.length === 0 && (
                                <div className="flex flex-col items-center justify-center h-[400px] text-center text-muted-foreground opacity-50">
                                    <Bot className="h-16 w-16 mb-4" />
                                    <p className="text-lg">Upload a document to begin the board meeting.</p>
                                    <p className="text-sm">Victoria (CEO), David (CTO), and Peter (CFO) are waiting.</p>
                                </div>
                            )}

                            {messages.map((m: any) => (
                                <div key={m.id} className={cn("flex gap-4", m.role === 'user' ? "justify-end" : "justify-start")}>
                                    {m.role !== 'user' && (
                                        <Avatar className="h-10 w-10 border border-white/10">
                                            <AvatarFallback className="bg-zinc-800 text-amber-500">AI</AvatarFallback>
                                            <AvatarImage src="/board-icon.png" />
                                        </Avatar>
                                    )}

                                    <div className={cn(
                                        "rounded-2xl px-6 py-4 max-w-[80%]",
                                        m.role === 'user'
                                            ? "bg-amber-600 text-white"
                                            : "bg-zinc-900/80 border border-white/5 text-zinc-100"
                                    )}>
                                        <div className="whitespace-pre-wrap leading-relaxed">
                                            {/* Simple highlighting for agent names */}
                                            {m.content.split(/(\*\*[A-Za-z]+\s\([A-Z]+\):\*\*)/g).map((part: string, i: number) => {
                                                if (part.match(/\*\*[A-Za-z]+\s\([A-Z]+\):\*\*/)) {
                                                    const [name, role] = part.replace(/\*\*/g, '').split(' (');
                                                    const roleClean = role.replace('):', '');
                                                    return (
                                                        <span key={i} className="block mt-4 first:mt-0 font-bold text-amber-400 mb-1">
                                                            {name} <span className="text-xs font-normal text-zinc-500 uppercase tracking-wider ml-1 border border-zinc-700 px-1 rounded">{roleClean}</span>
                                                        </span>
                                                    );
                                                }
                                                return <span key={i}>{part}</span>;
                                            })}
                                        </div>
                                    </div>

                                    {m.role === 'user' && (
                                        <Avatar className="h-10 w-10 border border-white/10">
                                            <AvatarFallback className="bg-amber-600">ME</AvatarFallback>
                                        </Avatar>
                                    )}
                                </div>
                            ))}
                            {isLoading && (
                                <div className="flex gap-4">
                                    <Avatar className="h-10 w-10 border border-white/10">
                                        <AvatarFallback className="bg-zinc-800 text-amber-500">AI</AvatarFallback>
                                    </Avatar>
                                    <div className="bg-zinc-900/80 border border-white/5 rounded-2xl px-6 py-4 flex items-center">
                                        <Loader2 className="h-4 w-4 animate-spin text-amber-500 mr-2" />
                                        <span className="text-zinc-400 text-sm">The board is deliberating...</span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </ScrollArea>

                    <div className="p-4 border-t border-white/10 bg-black/20">
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                const trimmedInput = inputValue.trim();

                                if (trimmedInput) {
                                    // User typed something, send their message
                                    const userMessage = {
                                        id: Date.now().toString(),
                                        role: 'user' as const,
                                        content: trimmedInput,
                                    };

                                    const updatedMessages = [...messages, userMessage];
                                    console.log('=== Sending Message ===');
                                    console.log('Messages count:', updatedMessages.length);
                                    console.log('Chunks count:', chunks?.length || 0);
                                    console.log('User message:', trimmedInput);

                                    setMessages(updatedMessages);
                                    setInputValue(''); // Clear input

                                    // Call API
                                    try {
                                        const requestBody = {
                                            messages: updatedMessages,
                                            chunks
                                        };

                                        const response = await fetch('/api/chat', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify(requestBody),
                                        });

                                        if (!response.ok) throw new Error('API request failed');

                                        const reader = response.body?.getReader();
                                        const decoder = new TextDecoder();
                                        let assistantMessage = '';

                                        if (reader) {
                                            const assistantId = (Date.now() + 1).toString();

                                            while (true) {
                                                const { done, value } = await reader.read();
                                                if (done) break;

                                                const chunk = decoder.decode(value);
                                                assistantMessage += chunk;

                                                setMessages([
                                                    ...updatedMessages,
                                                    { id: assistantId, role: 'assistant' as const, content: assistantMessage }
                                                ]);
                                            }
                                        }
                                    } catch (error) {
                                        console.error('Chat error:', error);
                                    }
                                } else if (file && !isLoading) {
                                    // No input but file exists, manually send auto message
                                    const autoMessage = {
                                        id: Date.now().toString(),
                                        role: 'user' as const,
                                        content: 'Please analyze this document.',
                                    };

                                    const updatedMessages = [...messages, autoMessage];
                                    setMessages(updatedMessages);

                                    // Manually call the API since reload/append don't exist
                                    try {
                                        const response = await fetch('/api/chat', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({
                                                messages: updatedMessages,
                                                chunks
                                            }),
                                        });

                                        if (!response.ok) throw new Error('API request failed');

                                        const reader = response.body?.getReader();
                                        const decoder = new TextDecoder();
                                        let assistantMessage = '';

                                        if (reader) {
                                            const assistantId = (Date.now() + 1).toString();

                                            while (true) {
                                                const { done, value } = await reader.read();
                                                if (done) break;

                                                const chunk = decoder.decode(value);
                                                assistantMessage += chunk;

                                                // Update messages with streaming response
                                                setMessages([
                                                    ...updatedMessages,
                                                    { id: assistantId, role: 'assistant' as const, content: assistantMessage }
                                                ]);
                                            }
                                        }
                                    } catch (error) {
                                        console.error('Chat error:', error);
                                    }
                                }
                            }}
                            className="flex gap-4"
                        >
                            <Input
                                value={inputValue}
                                onChange={(e) => setInputValue(e.target.value)}
                                placeholder={file ? "Ask about the document (or just click Send)..." : "Ask the board a question..."}
                                className="bg-zinc-900/50 border-white/10 focus-visible:ring-amber-500/50 text-white"
                            />
                            <Button
                                type="submit"
                                disabled={isLoading || (!inputValue.trim() && !file)}
                                className="bg-amber-600 hover:bg-amber-700 text-white min-w-[3rem]"
                            >
                                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                <span className="sr-only">Send</span>
                            </Button>
                        </form>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
