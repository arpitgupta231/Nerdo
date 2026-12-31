"use client";
import { useId, useRef, useState, useEffect } from "react";
import { flushSync } from "react-dom";
import { History, Search, X } from "lucide-react";
import { useViewerScope } from "@/components/navigation";
import { Input } from "@/components/ui/input";
import { accent } from "@/components/ui/editorial-styles";
import { cn } from "@/lib/utils";
import { historyFor } from "./recent-queries";
import { normalizePeopleQuery } from "@/modules/people-contract";

type Props = {
  kind: string;
  music: boolean;
  prompt: string;
  q: string;
  onSearch: (query: string) => void;
};

export function DiscoverSearch({ kind, music, prompt, q, onSearch }: Props) {
  const owner = useViewerScope();
  const people = kind === "people";
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const id = useId();
  const [, update] = useState(0);
  const history = open && owner ? historyFor(owner).read() : [];
  const items = history.filter((item) =>
    people
      ? !!normalizePeopleQuery(item)
      : !music || (item.length >= 2 && item.length <= 100),
  );
  const visible = items.length > 0;
  function show() {
    setOpen(true);
  }
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!form.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  function remove(next: string[]) {
    if (!owner) return;
    input.current?.focus({ preventScroll: true });
    historyFor(owner).save(next);
    update((v) => v + 1);
  }
  return (
    <form
      ref={form}
      role="search"
      action="/catalog"
      className="relative flex w-full items-center lg:max-w-[52%]"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const query = input.current!.value.trim();
        if (
          owner &&
          query &&
          (!music || query.length >= 2) &&
          (!people || normalizePeopleQuery(query))
        )
          historyFor(owner).remember(query);
        setOpen(false);
        onSearch(query);
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape" && visible) {
          event.preventDefault();
          input.current?.focus();
          setOpen(false);
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        if (!visible) {
          if (
            event.target !== input.current ||
            !owner ||
            !historyFor(owner).read().length
          )
            return;
          flushSync(show);
        }
        const rows = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>(
            "[data-recent]",
          ),
        );
        if (!rows.length) return;
        const i = rows.indexOf(event.target as HTMLButtonElement);
        const next =
          event.key === "ArrowDown" ? i + 1 : i < 0 ? rows.length - 1 : i - 1;
        event.preventDefault();
        (rows[next] ?? input.current)?.focus();
      }}
    >
      <input type="hidden" name="kind" value={kind} />
      <Input
        ref={input}
        type="search"
        enterKeyHint="search"
        aria-label={prompt}
        autoComplete="off"
        autoCapitalize={people ? "none" : undefined}
        spellCheck={people ? false : undefined}
        name="q"
        defaultValue={q}
        placeholder={prompt}
        aria-controls={visible ? id : undefined}
        aria-describedby={visible ? id + "-help" : undefined}
        onFocus={show}
        onClick={show}
        onChange={(e) => {
          if (e.currentTarget.value.trim()) setOpen(false);
          else show();
        }}
        maxLength={people ? 25 : music ? 100 : 120}
        pattern={music ? String.raw`\s*|\s*\S.*\S\s*` : undefined}
        title={
          music
            ? "Enter at least two characters or clear the search."
            : undefined
        }
        className="h-13 min-w-0 rounded-full border border-foreground/40 bg-surface pr-14 pl-5 text-base transition-colors hover:border-foreground/70 focus:border-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        className={cn(accent, "absolute right-1 size-11 shrink-0 px-0")}
        aria-label="Search"
        type="submit"
      >
        <Search />
      </button>
      {visible && (
        <div
          id={id}
          // Keep focus inside the form when browsers blur before a button click.
          onMouseDown={(event) => event.preventDefault()}
          role="group"
          aria-label="Recent searches"
          className="absolute inset-x-0 top-full z-30 mt-2 max-h-[min(26rem,48dvh)] overflow-y-auto overscroll-contain rounded-2xl border border-foreground/25 bg-surface p-2 shadow-lg"
        >
          <span id={id + "-help"} className="sr-only">
            Recent searches available. Use the up and down arrow keys to choose,
            Enter to search or Escape to dismiss.
          </span>
          <div className="flex items-center justify-between border-b border-foreground/15 pl-3 text-sm font-bold">
            Recent searches
            <button
              type="button"
              className="min-h-11 cursor-pointer px-3 text-xs text-muted-foreground hover:underline"
              onClick={() => remove([])}
            >
              Clear history
            </button>
          </div>
          {items.map((item) => (
            <div
              key={item}
              className="flex items-center rounded-xl hover:bg-foreground/5 focus-within:bg-foreground/5"
            >
              <button
                type="button"
                data-recent
                className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold"
                onClick={() => {
                  const field = input.current!;
                  field.value = item;
                  setOpen(false);
                  form.current?.requestSubmit();
                }}
              >
                <History
                  aria-hidden
                  size={16}
                  className="shrink-0 text-muted-foreground"
                />
                <span className="truncate">{item}</span>
              </button>
              <button
                type="button"
                aria-label={"Remove " + item + " from recent searches"}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-foreground"
                onClick={() =>
                  remove(history.filter((value) => value !== item))
                }
              >
                <X aria-hidden size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </form>
  );
}
