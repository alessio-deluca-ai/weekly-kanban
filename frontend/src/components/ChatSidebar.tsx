import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import clsx from "clsx";
import { ChatIcon, CloseIcon } from "@/components/icons";
import {
  fieldClass,
  greyButtonClass,
  iconButtonClass,
  mainButtonClass,
} from "@/components/styles";
import { errorMessage, type AISight, type ChatMessage } from "@/lib/api";

type SentMessage = ChatMessage & {
  /** What was switched on then, as the message may repeat it. */
  saw: AISight;
  note?: string;
};

const describeSight = (sees: AISight) => {
  const parts = ["your cards"];
  if (sees.linear) {
    parts.push("your Linear tasks");
  }
  if (sees.calendar) {
    parts.push("your busy and free hours (times only)");
  }
  return new Intl.ListFormat("en-GB").format(parts);
};

type ChatSidebarProps = {
  isOpen: boolean;
  /** Whether Send is the main button of the page, as there is only one. */
  isMain: boolean;
  /** What is switched on for the AI, besides the cards. */
  sees: AISight;
  /** Why the calendar cannot be read, although it is switched on. */
  calendarProblem: string;
  onClose: () => void;
  onAsk: (
    question: string,
    history: ChatMessage[]
  ) => Promise<{ reply: string; calendarProblem: string | null }>;
};

const Message = ({ role, content }: ChatMessage) => (
  <p
    className={clsx(
      "max-w-[85%] whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-sm",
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
  isMain,
  sees,
  calendarProblem,
  onClose,
  onAsk,
}: ChatSidebarProps) => {
  const [messages, setMessages] = useState<SentMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [error, setError] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const sendRef = useRef<HTMLButtonElement>(null);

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
    // Send is disabled now. In Safari, Tab is stuck on a button that is.
    if (document.activeElement === sendRef.current) {
      logRef.current?.focus();
    }
    setDraft("");
    setError("");
    setPendingQuestion(question);
    try {
      // Messages from when the AI saw more than now may repeat it.
      const history = messages
        .filter(
          ({ saw }) =>
            (sees.linear || !saw.linear) && (sees.calendar || !saw.calendar)
        )
        .map(({ role, content, saw }) => ({
          role,
          content,
          ...(saw.calendar && { withCalendar: true as const }),
        }));
      const answer = await onAsk(question, history);
      const note = answer.calendarProblem
        ? `Answered without your calendar. ${answer.calendarProblem}`
        : undefined;
      setMessages([
        ...messages,
        { role: "user", content: question, saw: sees },
        { role: "assistant", content: answer.reply, saw: sees, note },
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
      className="fixed inset-0 z-20 flex flex-col bg-[var(--panel)] sm:absolute sm:left-auto sm:w-[380px] sm:border-l sm:border-t sm:border-[var(--row-line)] sm:shadow-[var(--shadow)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text)]">
          <span className="text-[var(--text)]">
            <ChatIcon />
          </span>
          AI assistant
        </h2>
        <button
          tabIndex={0}
          type="button"
          onClick={onClose}
          aria-label="Hide AI assistant"
          title="Hide"
          className={`${iconButtonClass} hover:text-[var(--text)]`}
        >
          <CloseIcon />
        </button>
      </div>
      <div className="border-b border-[var(--line)] px-4 py-2 text-xs text-[var(--text-muted)]">
        <p>The AI sees {describeSight({ ...sees, calendar: sees.calendar && !calendarProblem })}.</p>
        {calendarProblem ? (
          <p className="mt-1 text-[var(--error)]">
            It does not get your calendar. {calendarProblem}
          </p>
        ) : null}
      </div>

      <div
        ref={logRef}
        role="log"
        tabIndex={-1}
        aria-label="Messages"
        className="flex flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4"
      >
        {messages.length === 0 && pendingQuestion === null ? (
          <p className="text-sm text-[var(--text-muted)]">
            Ask about your board, or ask for a change, such as &quot;Add a card to
            Backlog for booking the venue&quot;.
          </p>
        ) : null}
        {messages.map((message, index) => (
          <Fragment key={index}>
            <Message role={message.role} content={message.content} />
            {message.note ? (
              <p className="text-xs text-[var(--error)]">{message.note}</p>
            ) : null}
          </Fragment>
        ))}
        {pendingQuestion !== null ? (
          <>
            <Message role="user" content={pendingQuestion} />
            <p
              role="status"
              className="animate-pulse self-start text-sm text-[var(--text)]"
            >
              Thinking...
            </p>
          </>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-[var(--error)]">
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
          className={`${fieldClass} w-full resize-none`}
        />
        <button
          ref={sendRef}
          tabIndex={0}
          type="submit"
          disabled={pendingQuestion !== null || !draft.trim()}
          className={`${isMain ? mainButtonClass : greyButtonClass} w-full`}
        >
          Send
        </button>
      </form>
    </aside>
  );
};
