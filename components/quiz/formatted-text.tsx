import React from "react";
import { tokenizeQuizText } from "@/lib/quiz-utils";

interface FormattedTextProps {
  text?: string;
  className?: string;
}

export function FormattedText({ text, className }: FormattedTextProps) {
  const segments = tokenizeQuizText(text);
  if (!segments.length) return null;

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === "code-block") {
          return (
            <pre
              key={idx}
              className="my-2 overflow-x-auto rounded-md border bg-muted px-3 py-2 font-mono text-xs leading-relaxed text-foreground"
            >
              <code>{seg.value}</code>
            </pre>
          );
        }
        if (seg.type === "inline-code") {
          return (
            <code
              key={idx}
              className="mx-0.5 rounded border bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground"
            >
              {seg.value}
            </code>
          );
        }
        return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
      })}
    </span>
  );
}
