import { useRef, useState } from "react";
import { quietFieldClass, textButtonClass } from "@/components/styles";

type SearchBoxProps = { search: string; onSearch: (search: string) => void };

/** The word "Search", which a click turns into a field. It stays open with a text in it. */
export const SearchBox = ({ search, onSearch }: SearchBoxProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);

  /** Closes after the next click: closing moves the buttons, so a tap would miss them. */
  const closeAfterClick = () =>
    window.addEventListener(
      "click",
      () => setIsOpen(document.activeElement === fieldRef.current),
      { once: true }
    );

  const cancel = () => {
    onSearch("");
    setIsOpen(false);
    // The button is only there after the next drawing of the page.
    requestAnimationFrame(() => buttonRef.current?.focus());
  };

  return isOpen || search ? (
    <input
      ref={fieldRef}
      type="search"
      value={search}
      autoFocus
      onChange={(event) => onSearch(event.target.value)}
      onBlur={closeAfterClick}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          cancel();
        }
      }}
      aria-label="Search cards"
      placeholder="Search cards"
      className={`${quietFieldClass} w-[160px]`}
    />
  ) : (
    <button
      ref={buttonRef}
      type="button"
      tabIndex={0}
      onClick={() => setIsOpen(true)}
      className={textButtonClass}
    >
      Search
    </button>
  );
};
