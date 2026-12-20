import { useEffect, useRef, useState, type FormEvent } from "react";
import clsx from "clsx";
import { ApiError, type ChatMessage } from "@/lib/api";

type ChatSidebarProps = {
  isOpen: boolean;
  onToggle: () => void;
  onAsk: (question: string, history: ChatMessage[]) => Promise<string>;
};

const Message = ({ role, content }: ChatMessage) => (
  <p
    className={clsx(
      "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-6",
      role === "user"
        ? "self-end bg-[var(--primary-blue)] text-white"
        : "self-start border border-[var(--stroke)] bg-[var(--surface)] text-[var(--navy-dark)]"
    )}
  >
    {content}
  </p>
);

export const ChatSidebar = ({ isOpen, onToggle, onAsk }: ChatSidebarProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [error, setError] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages, pendingQuestion, error, isOpen]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = draft.trim();
    if (!question || pendingQuestion !== null) {
      return;
    }
    setDraft("");
    setError("");
    setPendingQuestion(question);
    try {
      const reply = await onAsk(question, messages);
      setMessages([
        ...messages,
        { role: "user", content: question },
        { role: "assistant", content: reply },
      ]);
    } catch (cause) {
      // Put the question back so it can be sent again.
      setDraft((current) => current || question);
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Could not reach the server. Please try again."
      );
    } finally {
      setPendingQuestion(null);
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggle}
        className="fixed bottom-6 right-6 z-20 rounded-full bg-[var(--secondary-purple)] px-6 py-3 text-sm font-semibold text-white shadow-[var(--shadow)] transition hover:brightness-110"
      >
        Ask AI
      </button>
    );
  }

  return (
    <aside
      aria-label="AI assistant"
      className="fixed inset-y-0 right-0 z-20 flex w-full flex-col border-l border-[var(--stroke)] bg-white shadow-[var(--shadow)] sm:w-[340px]"
    >
      <div className="flex items-center justify-between border-b border-[var(--stroke)] px-5 py-5">
        <div>
          <div className="h-2 w-10 rounded-full bg-[var(--accent-yellow)]" />
          <h2 className="mt-3 font-display text-lg font-semibold text-[var(--navy-dark)]">
            AI assistant
          </h2>
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-label="Hide AI assistant"
          className="rounded-full border border-[var(--stroke)] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:text-[var(--navy-dark)]"
        >
          Hide
        </button>
      </div>

      <div
        ref={logRef}
        role="log"
        aria-label="Messages"
        className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-5"
      >
        {messages.length === 0 && pendingQuestion === null ? (
          <p className="text-sm leading-6 text-[var(--gray-text)]">
            Ask about your board, or ask for a change, such as &quot;Add a card to
            Backlog for booking the venue&quot;.
          </p>
        ) : null}
        {messages.map((message, index) => (
          <Message key={index} {...message} />
        ))}
        {pendingQuestion !== null ? (
          <>
            <Message role="user" content={pendingQuestion} />
            <p
              role="status"
              className="animate-pulse self-start text-sm font-medium text-[var(--gray-text)]"
            >
              Thinking...
            </p>
          </>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm font-medium leading-6 text-red-700">
            {error}
          </p>
        ) : null}
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 border-t border-[var(--stroke)] px-5 py-5"
      >
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          aria-label="Message"
          placeholder="Ask about your board"
          rows={3}
          className="w-full resize-none rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none transition focus:border-[var(--primary-blue)]"
        />
        <button
          type="submit"
          disabled={pendingQuestion !== null || !draft.trim()}
          className="w-full rounded-full bg-[var(--secondary-purple)] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </aside>
  );
};
