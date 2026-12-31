'use client';

import React from 'react';
import { CheckSquare, Square } from 'lucide-react';

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  // Tokenize inline markdown safely into React nodes (never uses dangerouslySetInnerHTML)
  const nodes: React.ReactNode[] = [];
  const pattern =
    /(`[^`\n]+`|\*\*[^*\n]+\*\*|~~[^~\n]+~~|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\((https?:\/\/[^\s)]+)\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}_${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded bg-sand text-ink font-mono text-[0.82em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <del key={key} className="line-through opacity-70">
          {token.slice(2, -2)}
        </del>
      );
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[') && match[2]) {
      const labelEnd = token.indexOf('](');
      const label = token.slice(1, labelEnd);
      const href = match[2];
      nodes.push(
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-[#5C7B67] dark:text-[#A5C4AF] underline underline-offset-2 hover:opacity-80"
        >
          {label}
        </a>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'checklist'; items: { checked: boolean; text: string }[] }
  | { type: 'quote'; lines: string[] }
  | { type: 'code'; code: string }
  | { type: 'hr' }
  | { type: 'p'; text: string };

function parseMarkdownBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'code', code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i++;
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(trimmed)) {
      const qLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'quote', lines: qLines });
      continue;
    }

    // Checklist items (- [ ] or - [x])
    if (/^[-*+]\s+\[( |x|X)\]\s+/.test(trimmed)) {
      const items: { checked: boolean; text: string }[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(/^[-*+]\s+\[( |x|X)\]\s+(.*)$/);
        if (!m) break;
        items.push({ checked: m[1].toLowerCase() === 'x', text: m[2] });
        i++;
      }
      blocks.push({ type: 'checklist', items });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(/^[-*+]\s+(.*)$/);
        if (!m || /^\[( |x|X)\]\s+/.test(m[1])) break;
        items.push(m[1]);
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(/^\d+\.\s+(.*)$/);
        if (!m) break;
        items.push(m[1]);
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Regular paragraph (merge consecutive plain lines)
    const pLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next.startsWith('```') ||
        /^(#{1,3})\s+/.test(next) ||
        /^>\s?/.test(next) ||
        /^[-*+]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next)
      ) {
        break;
      }
      pLines.push(next);
      i++;
    }
    blocks.push({ type: 'p', text: pLines.join(' ') });
  }

  return blocks;
}

export function MarkdownPreview({
  content,
  compact = false,
  className = '',
}: {
  content: string;
  compact?: boolean;
  className?: string;
}) {
  const blocks = React.useMemo(() => parseMarkdownBlocks(content || ''), [content]);

  if (!content.trim() || blocks.length === 0) {
    return (
      <p className={`text-sm text-ink-muted/75 italic ${className}`}>
        No details added yet.
      </p>
    );
  }

  const visibleBlocks = compact ? blocks.slice(0, 6) : blocks;

  return (
    <div
      className={`${
        compact ? 'space-y-1.5 text-[13px] leading-relaxed' : 'space-y-3 text-sm leading-relaxed'
      } text-ink-muted break-words ${className}`}
    >
      {visibleBlocks.map((block, bIdx) => {
        const key = `b_${bIdx}`;
        if (block.type === 'heading') {
          if (block.level === 1) {
            return (
              <h3
                key={key}
                className={`font-editorial text-ink ${
                  compact ? 'text-sm font-semibold' : 'text-xl'
                }`}
              >
                {renderInline(block.text, key)}
              </h3>
            );
          }
          if (block.level === 2) {
            return (
              <h4
                key={key}
                className={`font-editorial text-ink ${
                  compact ? 'text-[13px] font-semibold' : 'text-lg'
                }`}
              >
                {renderInline(block.text, key)}
              </h4>
            );
          }
          return (
            <h5 key={key} className="font-semibold text-ink text-sm">
              {renderInline(block.text, key)}
            </h5>
          );
        }

        if (block.type === 'ul') {
          const items = compact ? block.items.slice(0, 4) : block.items;
          return (
            <ul key={key} className="space-y-1 pl-4 list-disc marker:text-[#789783]">
              {items.map((item, idx) => (
                <li key={`${key}_${idx}`}>{renderInline(item, `${key}_${idx}`)}</li>
              ))}
              {compact && block.items.length > 4 && (
                <li className="list-none -ml-4 text-xs text-ink-muted/70">
                  +{block.items.length - 4} more items
                </li>
              )}
            </ul>
          );
        }

        if (block.type === 'ol') {
          const items = compact ? block.items.slice(0, 4) : block.items;
          return (
            <ol
              key={key}
              className="space-y-1 pl-5 list-decimal marker:text-ink-muted/80 marker:tabular-nums"
            >
              {items.map((item, idx) => (
                <li key={`${key}_${idx}`}>{renderInline(item, `${key}_${idx}`)}</li>
              ))}
              {compact && block.items.length > 4 && (
                <li className="list-none -ml-5 text-xs text-ink-muted/70">
                  +{block.items.length - 4} more steps
                </li>
              )}
            </ol>
          );
        }

        if (block.type === 'checklist') {
          const items = compact ? block.items.slice(0, 4) : block.items;
          return (
            <ul key={key} className="space-y-1">
              {items.map((item, idx) => (
                <li key={`${key}_${idx}`} className="flex items-start gap-2">
                  {item.checked ? (
                    <CheckSquare className="w-3.5 h-3.5 mt-0.5 text-[#5C7B67] dark:text-[#A5C4AF] shrink-0" />
                  ) : (
                    <Square className="w-3.5 h-3.5 mt-0.5 text-ink-muted/60 shrink-0" />
                  )}
                  <span className={item.checked ? 'line-through opacity-65' : ''}>
                    {renderInline(item.text, `${key}_${idx}`)}
                  </span>
                </li>
              ))}
              {compact && block.items.length > 4 && (
                <li className="text-xs text-ink-muted/70 pl-5">
                  +{block.items.length - 4} more tasks
                </li>
              )}
            </ul>
          );
        }

        if (block.type === 'quote') {
          return (
            <blockquote
              key={key}
              className="rounded-lg bg-sand/70 px-3 py-2 italic text-ink/85"
            >
              {block.lines.map((ln, idx) => (
                <p key={`${key}_${idx}`}>{renderInline(ln, `${key}_${idx}`)}</p>
              ))}
            </blockquote>
          );
        }

        if (block.type === 'code') {
          return (
            <pre
              key={key}
              className="rounded-lg bg-sand/90 border border-line px-3 py-2 overflow-x-auto text-xs font-mono text-ink"
            >
              <code>{compact ? block.code.split('\n').slice(0, 3).join('\n') : block.code}</code>
            </pre>
          );
        }

        if (block.type === 'hr') {
          return <hr key={key} className="border-line my-2" />;
        }

        return <p key={key}>{renderInline(block.text, key)}</p>;
      })}
    </div>
  );
}
