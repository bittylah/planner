'use client';

export interface CaretCoords {
  /** Horizontal pixel offset from the left edge of the textarea element (includes paddingLeft). */
  left: number;
  /** Vertical pixel offset from the top edge of the textarea element (includes paddingTop). */
  top: number;
  /** Estimated visual line height at the caret position. */
  height: number;
  /** Total layout height of the mirrored text content. */
  scrollHeight: number;
}

const MIRROR_STYLE_PROPS: readonly (keyof CSSStyleDeclaration)[] = [
  'boxSizing',
  'width',
  'overflowX',
  'overflowY',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'borderStyle',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'fontStyle',
  'fontVariant',
  'fontWeight',
  'fontStretch',
  'fontSize',
  'fontFamily',
  'lineHeight',
  'textAlign',
  'textTransform',
  'textIndent',
  'textDecoration',
  'letterSpacing',
  'wordSpacing',
  'tabSize',
];

function syncMirrorStyles(textarea: HTMLTextAreaElement, mirror: HTMLDivElement): void {
  const computed = window.getComputedStyle(textarea);
  const style = mirror.style;

  style.position = 'absolute';
  style.visibility = 'hidden';
  style.pointerEvents = 'none';
  style.top = '0';
  style.left = '-9999px';
  style.height = 'auto';
  style.whiteSpace = 'pre-wrap';
  style.wordWrap = 'break-word';
  style.overflowWrap = 'break-word';

  for (const prop of MIRROR_STYLE_PROPS) {
    (style as any)[prop] = (computed as any)[prop];
  }

  // Match exact rendered width of the textarea (without scrollbar variance)
  style.width = `${textarea.clientWidth}px`;
  style.overflow = 'hidden';
}

/**
 * Measures the exact visual caret coordinates inside a textarea using a hidden mirror div.
 * Handles word-wrapping, variable-width fonts, letter-spacing, and trailing newlines accurately.
 */
export function measureTextareaCaret(
  textarea: HTMLTextAreaElement,
  mirror: HTMLDivElement,
  selectionIndex?: number
): CaretCoords {
  syncMirrorStyles(textarea, mirror);

  const text = textarea.value;
  const idx = Math.max(0, Math.min(text.length, selectionIndex ?? textarea.selectionStart ?? text.length));
  const beforeText = text.slice(0, idx);
  const afterText = text.slice(idx);

  mirror.textContent = '';

  const beforeNode = document.createTextNode(beforeText);
  const marker = document.createElement('span');
  // Zero-width space keeps empty/trailing-newline lines at the exact visual baseline
  marker.textContent = '\u200b';
  marker.style.display = 'inline-block';
  marker.style.width = '0px';

  const afterNode = document.createTextNode(afterText.length > 0 ? afterText : '.');

  mirror.appendChild(beforeNode);
  mirror.appendChild(marker);
  mirror.appendChild(afterNode);

  const computedLineHeight = parseFloat(window.getComputedStyle(textarea).lineHeight);
  const lineHeight =
    Number.isFinite(computedLineHeight) && computedLineHeight > 0
      ? computedLineHeight
      : marker.offsetHeight || 28;

  return {
    left: marker.offsetLeft,
    top: marker.offsetTop,
    height: lineHeight,
    scrollHeight: mirror.scrollHeight,
  };
}

/**
 * Finds the character index on the same visual line as `referenceIndex` whose horizontal
 * position inside the textarea is closest to `targetLeftPx` (used during manual rail scrubbing).
 */
export function findCaretIndexAtVisualX(
  textarea: HTMLTextAreaElement,
  mirror: HTMLDivElement,
  referenceIndex: number,
  targetLeftPx: number
): number {
  const text = textarea.value;
  if (!text) return 0;

  syncMirrorStyles(textarea, mirror);
  const ref = measureTextareaCaret(textarea, mirror, referenceIndex);
  const targetLineY = ref.top;
  const lineTolerance = Math.max(6, ref.height * 0.45);

  // Narrow search window to the logical paragraph containing referenceIndex
  const paraStart = Math.max(0, text.lastIndexOf('\n', Math.max(0, referenceIndex - 1)) + 1);
  const nextNl = text.indexOf('\n', referenceIndex);
  const paraEnd = nextNl === -1 ? text.length : nextNl;

  let bestIdx = referenceIndex;
  let bestDiff = Infinity;

  // Measure every char in the logical paragraph (capped for huge pasted blocks)
  const step = paraEnd - paraStart > 600 ? Math.ceil((paraEnd - paraStart) / 300) : 1;
  for (let i = paraStart; i <= paraEnd; i += step) {
    const coords = measureTextareaCaret(textarea, mirror, i);
    if (Math.abs(coords.top - targetLineY) > lineTolerance) continue;
    const diff = Math.abs(coords.left - targetLeftPx);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }

  return bestIdx;
}
