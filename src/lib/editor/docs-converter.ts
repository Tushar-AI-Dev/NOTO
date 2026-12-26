import type { JSONContent } from "@tiptap/core";
import type { docs_v1 } from "googleapis";

type TextAlignment = "left" | "center" | "right" | "justify";

interface TextRun {
  text: string;
  marks: {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    strikethrough?: boolean;
    code?: boolean;
    link?: string;
    highlight?: boolean;
  };
}

function collectRuns(node: JSONContent | undefined): TextRun[] {
  if (!node) return [];
  if (node.type === "text" && typeof node.text === "string") {
    const marks: TextRun["marks"] = {};
    for (const m of node.marks ?? []) {
      if (m.type === "bold") marks.bold = true;
      if (m.type === "italic") marks.italic = true;
      if (m.type === "underline") marks.underline = true;
      if (m.type === "strike") marks.strikethrough = true;
      if (m.type === "code") marks.code = true;
      if (m.type === "highlight") marks.highlight = true;
      if (m.type === "link" && typeof m.attrs?.href === "string") {
        marks.link = m.attrs.href;
      }
    }
    return [{ text: node.text, marks }];
  }
  if (node.type === "hardBreak") {
    return [{ text: "\n", marks: {} }];
  }
  const runs: TextRun[] = [];
  for (const child of node.content ?? []) {
    runs.push(...collectRuns(child));
  }
  return runs;
}

function mapAlignmentToDocs(align?: unknown): string | undefined {
  switch (align) {
    case "left":
      return "START";
    case "center":
      return "CENTER";
    case "right":
      return "END";
    case "justify":
      return "JUSTIFIED";
    default:
      return undefined;
  }
}

function mapDocsAlignmentToTiptap(align?: string | null): TextAlignment | undefined {
  switch (align) {
    case "START":
      return "left";
    case "CENTER":
      return "center";
    case "END":
      return "right";
    case "JUSTIFIED":
      return "justify";
    default:
      return undefined;
  }
}

/**
 * Converts Tiptap JSONContent into Google Docs API batchUpdate requests
 * targeting an empty document body starting at index 1.
 */
export function tiptapToDocsRequests(doc: JSONContent): docs_v1.Schema$Request[] {
  const requests: docs_v1.Schema$Request[] = [];
  let cursor = 1;

  const insertParagraphBlock = (
    runs: TextRun[],
    options: {
      namedStyleType?: string;
      alignment?: unknown;
      bulletPreset?: string;
      indentStartPt?: number;
      quote?: boolean;
      codeBlock?: boolean;
      prefix?: string;
    } = {}
  ) => {
    const startIndex = cursor;
    let combinedText = options.prefix ?? "";
    const runRanges: Array<{ start: number; end: number; marks: TextRun["marks"] }> = [];

    if (options.prefix) {
      cursor += options.prefix.length;
    }

    for (const run of runs) {
      if (!run.text) continue;
      const rStart = cursor;
      combinedText += run.text;
      cursor += run.text.length;
      runRanges.push({ start: rStart, end: cursor, marks: run.marks });
    }

    combinedText += "\n";
    cursor += 1;
    const endIndex = cursor;

    requests.push({
      insertText: {
        location: { index: startIndex },
        text: combinedText,
      },
    });

    const paragraphStyle: docs_v1.Schema$ParagraphStyle = {};
    const fields: string[] = [];

    if (options.namedStyleType) {
      paragraphStyle.namedStyleType = options.namedStyleType;
      fields.push("namedStyleType");
    }

    const mappedAlign = mapAlignmentToDocs(options.alignment);
    if (mappedAlign) {
      paragraphStyle.alignment = mappedAlign;
      fields.push("alignment");
    }

    if (options.indentStartPt && options.indentStartPt > 0) {
      paragraphStyle.indentStart = { magnitude: options.indentStartPt, unit: "PT" };
      fields.push("indentStart");
    }

    if (options.quote) {
      paragraphStyle.borderLeft = {
        color: { color: { rgbColor: { red: 0.72, green: 0.7, blue: 0.67 } } },
        width: { magnitude: 2, unit: "PT" },
        padding: { magnitude: 10, unit: "PT" },
        dashStyle: "SOLID",
      };
      paragraphStyle.indentStart = { magnitude: 18, unit: "PT" };
      fields.push("borderLeft", "indentStart");
    }

    if (fields.length > 0) {
      requests.push({
        updateParagraphStyle: {
          range: { startIndex, endIndex },
          paragraphStyle,
          fields: fields.join(","),
        },
      });
    }

    if (options.bulletPreset) {
      requests.push({
        createParagraphBullets: {
          range: { startIndex, endIndex },
          bulletPreset: options.bulletPreset,
        },
      });
    }

    if (options.codeBlock && endIndex - 1 > startIndex) {
      requests.push({
        updateTextStyle: {
          range: { startIndex, endIndex: endIndex - 1 },
          textStyle: {
            weightedFontFamily: { fontFamily: "Courier New" },
            fontSize: { magnitude: 9.5, unit: "PT" },
            backgroundColor: {
              color: { rgbColor: { red: 0.96, green: 0.95, blue: 0.94 } },
            },
          },
          fields: "weightedFontFamily,fontSize,backgroundColor",
        },
      });
    }

    for (const r of runRanges) {
      if (r.end <= r.start) continue;
      const textStyle: docs_v1.Schema$TextStyle = {};
      const styleFields: string[] = [];

      if (r.marks.bold) {
        textStyle.bold = true;
        styleFields.push("bold");
      }
      if (r.marks.italic) {
        textStyle.italic = true;
        styleFields.push("italic");
      }
      if (r.marks.underline) {
        textStyle.underline = true;
        styleFields.push("underline");
      }
      if (r.marks.strikethrough) {
        textStyle.strikethrough = true;
        styleFields.push("strikethrough");
      }
      if (r.marks.code) {
        textStyle.weightedFontFamily = { fontFamily: "Courier New" };
        textStyle.backgroundColor = {
          color: { rgbColor: { red: 0.95, green: 0.94, blue: 0.92 } },
        };
        styleFields.push("weightedFontFamily", "backgroundColor");
      }
      if (r.marks.highlight) {
        textStyle.backgroundColor = {
          color: { rgbColor: { red: 0.99, green: 0.9, blue: 0.54 } },
        };
        styleFields.push("backgroundColor");
      }
      if (r.marks.link) {
        textStyle.link = { url: r.marks.link };
        styleFields.push("link");
      }

      if (styleFields.length > 0) {
        requests.push({
          updateTextStyle: {
            range: { startIndex: r.start, endIndex: r.end },
            textStyle,
            fields: styleFields.join(","),
          },
        });
      }
    }
  };

  const processNode = (node: JSONContent, depth = 0) => {
    switch (node.type) {
      case "heading": {
        const level = Number(node.attrs?.level ?? 1);
        const namedStyleType =
          level === 1 ? "HEADING_1" : level === 2 ? "HEADING_2" : "HEADING_3";
        insertParagraphBlock(collectRuns(node), {
          namedStyleType,
          alignment: node.attrs?.textAlign,
        });
        break;
      }
      case "paragraph": {
        insertParagraphBlock(collectRuns(node), {
          alignment: node.attrs?.textAlign,
        });
        break;
      }
      case "blockquote": {
        const children = node.content ?? [];
        for (const child of children) {
          insertParagraphBlock(collectRuns(child), {
            quote: true,
            alignment: child.attrs?.textAlign,
          });
        }
        break;
      }
      case "codeBlock": {
        const rawText = collectRuns(node)
          .map((r) => r.text)
          .join("");
        const lines = rawText.split("\n");
        for (const line of lines) {
          insertParagraphBlock([{ text: line, marks: {} }], {
            codeBlock: true,
          });
        }
        break;
      }
      case "bulletList": {
        for (const item of node.content ?? []) {
          for (const child of item.content ?? []) {
            if (child.type === "paragraph") {
              insertParagraphBlock(collectRuns(child), {
                bulletPreset: "BULLET_DISC_CIRCLE_SQUARE",
                indentStartPt: depth > 0 ? depth * 18 : undefined,
              });
            } else {
              processNode(child, depth + 1);
            }
          }
        }
        break;
      }
      case "orderedList": {
        for (const item of node.content ?? []) {
          for (const child of item.content ?? []) {
            if (child.type === "paragraph") {
              insertParagraphBlock(collectRuns(child), {
                bulletPreset: "NUMBERED_DECIMAL_ALPHA_ROMAN",
                indentStartPt: depth > 0 ? depth * 18 : undefined,
              });
            } else {
              processNode(child, depth + 1);
            }
          }
        }
        break;
      }
      case "taskList": {
        for (const item of node.content ?? []) {
          for (const child of item.content ?? []) {
            if (child.type === "paragraph") {
              insertParagraphBlock(collectRuns(child), {
                bulletPreset: "BULLET_CHECKBOX",
                indentStartPt: depth > 0 ? depth * 18 : undefined,
              });
            } else {
              processNode(child, depth + 1);
            }
          }
        }
        break;
      }
      case "table": {
        // Represent table cleanly as tab/pipe-separated readable rows in Google Docs
        // so content always round-trips reliably without fragile index math.
        for (const row of node.content ?? []) {
          const cells = (row.content ?? []).map((cell) =>
            collectRuns(cell)
              .map((r) => r.text)
              .join("")
              .trim()
          );
          insertParagraphBlock([{ text: cells.join(" | "), marks: {} }]);
        }
        break;
      }
      case "horizontalRule": {
        insertParagraphBlock([{ text: "────────────────────────", marks: {} }]);
        break;
      }
      default: {
        if (Array.isArray(node.content) && node.content.length > 0) {
          for (const child of node.content) {
            processNode(child, depth);
          }
        } else if (typeof node.text === "string" && node.text.trim()) {
          insertParagraphBlock([{ text: node.text, marks: {} }]);
        }
      }
    }
  };

  const rootContent = doc.content ?? [];
  if (rootContent.length === 0) {
    return requests;
  }

  for (const block of rootContent) {
    processNode(block);
  }

  return requests;
}

/**
 * Converts a Google Docs API Document resource into Tiptap JSONContent.
 */
export function docsToTiptap(doc: docs_v1.Schema$Document): JSONContent {
  const bodyContent = doc.body?.content ?? [];
  const blocks: JSONContent[] = [];

  for (const element of bodyContent) {
    if (element.paragraph) {
      const paragraph = element.paragraph;
      const namedStyle = paragraph.paragraphStyle?.namedStyleType;
      const alignment = mapDocsAlignmentToTiptap(paragraph.paragraphStyle?.alignment);

      const inlineContent: JSONContent[] = [];
      for (const pe of paragraph.elements ?? []) {
        const textRun = pe.textRun;
        if (!textRun || typeof textRun.content !== "string") continue;

        const raw = textRun.content.replace(/\n$/, "");
        if (!raw) continue;

        const ts = textRun.textStyle;
        const marks: Array<{ type: string; attrs?: Record<string, unknown> }> = [];
        if (ts?.bold) marks.push({ type: "bold" });
        if (ts?.italic) marks.push({ type: "italic" });
        if (ts?.underline) marks.push({ type: "underline" });
        if (ts?.strikethrough) marks.push({ type: "strike" });
        if (ts?.link?.url) {
          marks.push({ type: "link", attrs: { href: ts.link.url } });
        }

        const node: JSONContent = { type: "text", text: raw };
        if (marks.length > 0) node.marks = marks;
        inlineContent.push(node);
      }

      if (namedStyle === "HEADING_1" || namedStyle === "HEADING_2" || namedStyle === "HEADING_3") {
        const level = namedStyle === "HEADING_1" ? 1 : namedStyle === "HEADING_2" ? 2 : 3;
        blocks.push({
          type: "heading",
          attrs: { level, ...(alignment ? { textAlign: alignment } : {}) },
          content: inlineContent.length > 0 ? inlineContent : undefined,
        });
      } else if (paragraph.bullet) {
        const textFirst =
          inlineContent[0]?.type === "text" && typeof inlineContent[0].text === "string"
            ? inlineContent[0].text
            : "";
        const glyphType = paragraph.bullet.listId
          ? doc.lists?.[paragraph.bullet.listId]?.listProperties?.nestingLevels?.[0]
              ?.glyphType
          : undefined;
        const orderedGlyphTypes = new Set([
          "DECIMAL",
          "ZERO_DECIMAL",
          "UPPER_ALPHA",
          "ALPHA",
          "UPPER_ROMAN",
          "ROMAN",
        ]);
        const listType =
          glyphType === "CHECKBOX"
            ? "taskList"
            : glyphType && orderedGlyphTypes.has(glyphType)
              ? "orderedList"
              : "bulletList";

        if (listType === "taskList" || textFirst.startsWith("☑ ") || textFirst.startsWith("☐ ")) {
          const hasPrefix = textFirst.startsWith("☑ ") || textFirst.startsWith("☐ ");
          const checked = textFirst.startsWith("☑ ");
          const updatedInline = hasPrefix
            ? inlineContent.map((n, i) =>
                i === 0 && n.type === "text" && typeof n.text === "string"
                  ? { ...n, text: n.text.slice(2) }
                  : n
              )
            : inlineContent;
          const item: JSONContent = {
            type: "taskItem",
            attrs: { checked },
            content: [
              {
                type: "paragraph",
                content: updatedInline.length > 0 ? updatedInline : undefined,
              },
            ],
          };
          const prev = blocks[blocks.length - 1];
          if (prev?.type === "taskList") {
            prev.content = [...(prev.content ?? []), item];
          } else {
            blocks.push({ type: "taskList", content: [item] });
          }
        } else {
          const listItem: JSONContent = {
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: inlineContent.length > 0 ? inlineContent : undefined,
              },
            ],
          };
          const prev = blocks[blocks.length - 1];
          if (prev?.type === listType) {
            prev.content = [...(prev.content ?? []), listItem];
          } else {
            blocks.push({ type: listType, content: [listItem] });
          }
        }
      } else {
        // Check if paragraph was serialized as a checklist item
        const firstText =
          inlineContent[0]?.type === "text" && typeof inlineContent[0].text === "string"
            ? inlineContent[0].text
            : "";
        if (firstText.startsWith("☑ ") || firstText.startsWith("☐ ")) {
          const checked = firstText.startsWith("☑ ");
          const updatedInline = inlineContent.map((n, i) =>
            i === 0 && n.type === "text" && typeof n.text === "string"
              ? { ...n, text: n.text.slice(2) }
              : n
          );
          const item: JSONContent = {
            type: "taskItem",
            attrs: { checked },
            content: [{ type: "paragraph", content: updatedInline }],
          };
          const prev = blocks[blocks.length - 1];
          if (prev?.type === "taskList") {
            prev.content = [...(prev.content ?? []), item];
          } else {
            blocks.push({ type: "taskList", content: [item] });
          }
        } else if (inlineContent.length > 0 || blocks.length > 0) {
          blocks.push({
            type: "paragraph",
            attrs: alignment ? { textAlign: alignment } : undefined,
            content: inlineContent.length > 0 ? inlineContent : undefined,
          });
        }
      }
    } else if (element.table) {
      const rows: JSONContent[] = [];
      const tableRows = element.table.tableRows ?? [];
      for (let rIdx = 0; rIdx < tableRows.length; rIdx++) {
        const tr = tableRows[rIdx];
        const cells: JSONContent[] = [];
        for (const tc of tr.tableCells ?? []) {
          const cellParagraphs: JSONContent[] = [];
          for (const c of tc.content ?? []) {
            if (!c.paragraph) continue;
            const inline: JSONContent[] = [];
            for (const pe of c.paragraph.elements ?? []) {
              const textRun = pe.textRun;
              if (!textRun || typeof textRun.content !== "string") continue;
              const raw = textRun.content.replace(/\n$/, "");
              if (!raw) continue;
              const ts = textRun.textStyle;
              const marks: Array<{ type: string; attrs?: Record<string, unknown> }> = [];
              if (ts?.bold) marks.push({ type: "bold" });
              if (ts?.italic) marks.push({ type: "italic" });
              if (ts?.underline) marks.push({ type: "underline" });
              if (ts?.strikethrough) marks.push({ type: "strike" });
              if (ts?.link?.url) {
                marks.push({ type: "link", attrs: { href: ts.link.url } });
              }
              const node: JSONContent = { type: "text", text: raw };
              if (marks.length > 0) node.marks = marks;
              inline.push(node);
            }
            cellParagraphs.push({
              type: "paragraph",
              content: inline.length > 0 ? inline : undefined,
            });
          }
          cells.push({
            type: rIdx === 0 ? "tableHeader" : "tableCell",
            content:
              cellParagraphs.length > 0
                ? cellParagraphs
                : [{ type: "paragraph" }],
          });
        }
        rows.push({ type: "tableRow", content: cells });
      }
      if (rows.length > 0) {
        blocks.push({ type: "table", content: rows });
      }
    }
  }

  return {
    type: "doc",
    content: blocks.length > 0 ? blocks : [{ type: "paragraph" }],
  };
}
