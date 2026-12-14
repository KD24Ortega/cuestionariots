import { Fragment } from "react";

type Segment =
  | { type: "text"; content: string }
  | { type: "code"; lang: string; content: string };

function splitCodeBlocks(input: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      const before = input.slice(lastIndex, match.index);
      if (before.trim().length > 0) {
        segments.push({ type: "text", content: before.replace(/^\n+|\n+$/g, "") });
      }
    }
    segments.push({
      type: "code",
      lang: match[1] ?? "",
      content: (match[2] ?? "").replace(/\r?\n$/, "")
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    const rest = input.slice(lastIndex);
    if (rest.trim().length > 0) {
      segments.push({ type: "text", content: rest.replace(/^\n+|\n+$/g, "") });
    }
  }

  if (!segments.length) {
    segments.push({ type: "text", content: input });
  }
  return segments;
}

function renderInlineCode(text: string) {
  const parts = text.split(/(`[^`\n]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code key={idx} className="quiz-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

type Props = {
  text: string;
  className?: string;
};

export function FormattedText({ text, className = "" }: Props) {
  const segments = splitCodeBlocks(text);

  return (
    <div className={className}>
      {segments.map((seg, i) =>
        seg.type === "code" ? (
          <div key={i} className="my-2">
            {seg.lang && (
              <div className="small text-body-secondary text-uppercase fw-semibold mb-1" style={{ fontSize: "0.7rem" }}>
                {seg.lang}
              </div>
            )}
            <pre className="quiz-codeblock mb-0">
              <code>{seg.content}</code>
            </pre>
          </div>
        ) : (
          <div key={i} className="quiz-prewrap">
            {renderInlineCode(seg.content)}
          </div>
        )
      )}
    </div>
  );
}
