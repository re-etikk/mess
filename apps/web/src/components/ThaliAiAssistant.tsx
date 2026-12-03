'use client';

import { FormEvent, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, ChevronRight, LifeBuoy, Send, Sparkles, X } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: Array<{ label: string; route: string }>;
}

export default function ThaliAiAssistant({
  role = 'customer',
  providerId,
}: {
  role?: 'customer' | 'provider' | 'guest';
  providerId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        role === 'provider'
          ? 'Namaste Partner! Ask me about your 6-digit daily counter PIN, approving passes, menu scanning, or raising a support ticket.'
          : 'Namaste! Ask me about local messes, PDF tax invoices, 6-digit check-in codes, plan upgrades, or raising a support ticket.',
      actions: [
        role === 'provider'
          ? { label: 'Raise Support Ticket', route: '/contact' }
          : { label: 'Explore Kitchens', route: '/explore' },
      ],
    },
  ]);

  const listEndRef = useRef<HTMLDivElement | null>(null);

  const quickPrompts =
    role === 'provider'
      ? ['Daily 6-digit QR code help', 'How do pass upgrades settle?', 'Raise a support token']
      : ['Where is my PDF invoice?', 'QR scan says no active plan', 'How does plan upgrade credit work?'];

  async function sendQuestion(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setBusy(true);
    setTimeout(() => listEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

    try {
      const res = await fetch('/api/ai/support-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          role,
          provider_id: providerId,
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      const reply =
        json.reply ||
        'I can help you raise a 6-digit support ticket or navigate your Thali workspace. Visit Support for direct team care.';
      const actions = Array.isArray(json.suggested_actions) ? json.suggested_actions : [];
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply,
          actions,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'Connection slipped momentarily. You can also visit Contact Support to get a 6-digit tracking token.',
          actions: [{ label: 'Contact Support', route: '/contact' }],
        },
      ]);
    } finally {
      setBusy(false);
      setTimeout(() => listEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Thali AI Assistant"
          className="group flex items-center gap-2.5 rounded-full bg-[#1C1C1C] dark:bg-[#E23744] text-white px-4 py-3 text-xs font-extrabold shadow-xl hover:scale-[1.03] active:scale-[0.98] transition-all border border-white/10"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E23744] dark:bg-white/20">
            <Sparkles size={14} className="text-white" />
          </span>
          <span>Thali AI Help</span>
        </button>
      ) : (
        <section
          aria-label="Thali AI Support Assistant"
          className="w-[340px] sm:w-[375px] max-w-[calc(100vw-24px)] rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#14161D] shadow-2xl overflow-hidden flex flex-col"
          style={{ height: '480px', maxHeight: '78vh' }}
        >
          <header className="flex items-center justify-between px-4 py-3 bg-[#E23744] text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                <Bot size={17} />
              </div>
              <div>
                <p className="text-xs font-extrabold tracking-tight leading-tight">Thali AI Assistant</p>
                <p className="text-[10.5px] text-white/85">Gemini-powered Meal &amp; Ticket Care</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-white/90 hover:bg-white/15 transition"
              aria-label="Close AI Assistant"
            >
              <X size={16} />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FAFAFA] dark:bg-[#0F1115]">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#E23744] text-white rounded-br-sm font-medium'
                      : 'bg-white dark:bg-[#1B1E27] text-slate-900 dark:text-slate-100 border border-gray-200 dark:border-zinc-800 rounded-bl-sm'
                  }`}
                >
                  {m.content}
                </div>
                {m.role === 'assistant' && m.actions && m.actions.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.actions.map((act) => {
                      const href = act.route === 'create_ticket' ? '/contact' : act.route;
                      return (
                        <Link
                          key={act.label + href}
                          href={href}
                          className="inline-flex items-center gap-1 rounded-full border border-[#E23744]/30 bg-white dark:bg-[#1B1E27] px-2.5 py-1 text-[11px] font-bold text-[#E23744] hover:bg-[#FFF0F0] dark:hover:bg-[#E23744]/15 transition"
                        >
                          {act.route === 'create_ticket' && <LifeBuoy size={11} />}
                          <span>{act.label}</span>
                          <ChevronRight size={11} />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 px-1">
                Thinking...
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          <div className="px-3 py-2 border-t border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#14161D]">
            <div className="flex gap-1.5 overflow-x-auto pb-2 no-scrollbar">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => void sendQuestion(qp)}
                  className="shrink-0 rounded-full border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-900 px-2.5 py-1 text-[10.5px] font-semibold text-gray-700 dark:text-gray-200 hover:border-[#E23744] transition"
                >
                  {qp}
                </button>
              ))}
            </div>
            <form onSubmit={onSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything about passes, QR, bills..."
                className="flex-1 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-[#1B1E27] px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-[#E23744]"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E23744] text-white disabled:opacity-45 hover:bg-[#c52431] transition"
                aria-label="Send message"
              >
                <Send size={13} />
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
