import { useEffect, useRef, useState, type FormEvent } from "react";
import clsx from "clsx";
import { ChatIcon, CloseIcon } from "@/components/icons";
import { errorMessage, type ChatMessage } from "@/lib/api";

type SentMessage = ChatMessage & { withLinear: boolean };

type ChatSidebarProps = {
  isOpen: boolean;
  /** Whether the AI also gets the Linear tasks. */
  seesLinear: boolean;
  onClose: () => void;
  onAsk: (question: string, history: ChatMessage[]) => Promise<string>;
};

const Message = ({ role, content }: ChatMessage) => (
  <p
    className={clsx(
      "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-6",
      role === "user"
        ? "self-end bg-[var(--hover)] text-[var(--text)]"
        : "self-start border border-[var(--line)] bg-[var(--background)] text-[var(--text)]"
    )}
  >
    {content}
  </p>
);

export const ChatSidebar = ({
  isOpen,
  seesLinear,
  onClose,
  onAsk,
}: ChatSidebarProps) => {
  const [messages, setMessages] = useState<SentMessage[]>([]);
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
      // Messages from when the AI saw the Linear tasks may repeat them.
      const history = messages
        .filter(({ withLinear }) => seesLinear || !withLinear)
        .map(({ role, content }) => ({ role, content }));
      const reply = await onAsk(question, history);
      setMessages([
        ...messages,
        { role: "user", content: question, withLinear: seesLinear },
        { role: "assistant", content: reply, withLinear: seesLinear },
      ]);
    } catch (cause) {
      // Put the question back so it can be sent again.
      setDraft((current) => current || question);
      setError(errorMessage(cause));
    } finally {
      setPendingQuestion(null);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <aside
      aria-label="AI assistant"
      className="fixed inset-y-0 right-0 z-20 flex w-full flex-col border-l border-[var(--line)] bg-[var(--panel)] shadow-[var(--shadow)] sm:w-[320px]"
    >
      <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--text)]">
          <span className="text-[var(--text)]">
            <ChatIcon />
          </span>
          AI assistant
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Hide AI assistant"
          title="Hide"
          className="rounded-lg p-2.5 text-[var(--text-muted)] transition hover:bg-[var(--hover)] hover:text-[var(--text)]"
        >
          <CloseIcon />
        </button>
      </div>
      <p className="border-b border-[var(--line)] px-4 py-2 text-xs text-[var(--text-muted)]">
        The AI sees {seesLinear ? "your cards and your Linear tasks" : "your cards"}.
      </p>

      <div
        ref={logRef}
        role="log"
        aria-label="Messages"
        className="flex flex-1 flex-col gap-3 overflow-y-auto p-4"
      >
        {messages.length === 0 && pendingQuestion === null ? (
          <p className="text-sm leading-6 text-[var(--text-muted)]">
            Ask about your board, or ask for a change, such as &quot;Add a card to
            Backlog for booking the venue&quot;.
          </p>
        ) : null}
        {messages.map((message, index) => (
          <Message key={index} role={message.role} content={message.content} />
        ))}
        {pendingQuestion !== null ? (
          <>
            <Message role="user" content={pendingQuestion} />
            <p
              role="status"
              className="animate-pulse self-start text-sm font-medium text-[var(--text)]"
            >
              Thinking...
            </p>
          </>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm font-medium leading-6 text-[var(--error)]">
            {error}
          </p>
        ) : null}
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 border-t border-[var(--line)] p-4"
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
          className="w-full resize-none rounded-xl border border-[var(--line)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text)] transition"
        />
        <button
          type="submit"
          disabled={pendingQuestion !== null || !draft.trim()}
          className="w-full rounded-full bg-[var(--accent)] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--on-accent)] transition hover:brightness-110 disabled:bg-[var(--hover)] disabled:text-[var(--text-muted)]"
        >
          Send
        </button>
      </form>
    </aside>
  );
};
