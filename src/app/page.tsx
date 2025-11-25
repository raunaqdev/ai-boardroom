import { ChatInterface } from '@/components/chat-interface';

export default function Home() {
    return (
        <main className="h-[100dvh] overflow-hidden bg-zinc-950 text-zinc-100 selection:bg-amber-500/30">
            <div className="fixed inset-0 z-0">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-800 via-zinc-950 to-black opacity-80" />
                {/* <div className="absolute inset-0 bg-[url('/noise.png')] opacity-[0.03] mix-blend-overlay" /> */}
            </div>
            <div className="relative z-10">
                <ChatInterface />
            </div>
        </main>
    );
}
