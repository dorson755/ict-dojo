/**
 * Server-side text extraction for exam document uploads.
 *
 * .docx files are unzipped and their `word/document.xml` is parsed into lines
 * with lightweight layout markers ([center], [right], [justify], [indent] and
 * <TAB>) because letter and envelope grading depends on alignment and tab stops,
 * not just wording. PDFs go through pdf-parse; images are flagged for manual
 * review without retaining their payload. Anything unreadable degrades to notes so the
 * teacher is told to grade that file manually instead of the request failing.
 */
import { strFromU8, unzipSync } from 'fflate';

export interface ExtractedDocument {
  kind: 'text' | 'image' | 'unreadable';
  /** Extracted text with layout markers; only set when kind === 'text'. */
  text?: string;
  mediaType?: string;
  /** Human-readable warnings (truncation, why a file could not be read). */
  notes: string[];
}

export const MAX_EXTRACTED_CHARS = 12_000;

const IMAGE_MEDIA_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

type DetectedKind = 'docx' | 'pdf' | 'image' | 'doc' | 'unknown';

function extensionOf(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  return dot >= 0 ? base.slice(dot).toLowerCase() : '';
}

function detectKind(filename: string, contentType: string, bytes: Uint8Array): DetectedKind {
  const ascii = (start: number, end: number) => strFromU8(bytes.subarray(start, end));
  if (bytes.length >= 4) {
    if (ascii(0, 4) === '%PDF') return 'pdf';
    if (
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)
    ) {
      return 'docx';
    }
    if (ascii(0, 4) === 'RIFF' && bytes.length >= 12 && ascii(8, 12) === 'WEBP') return 'image';
  }
  if (bytes.length >= 3 && bytes[0] === 0x89 && ascii(1, 3) === 'PN') return 'image';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'image';

  const ext = extensionOf(filename);
  const ct = (contentType || '').trim().toLowerCase();
  if (ext === '.docx' || ct.includes('wordprocessingml')) return 'docx';
  if (ext === '.pdf' || ct === 'application/pdf') return 'pdf';
  if (ext === '.doc' || ct === 'application/msword') return 'doc';
  if (IMAGE_MEDIA_TYPES[ext] || ct.startsWith('image/')) return 'image';
  return 'unknown';
}

const XML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, (match, entity: string) => {
    if (entity[0] === '#') {
      const code =
        entity[1] === 'x' || entity[1] === 'X'
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return XML_ENTITIES[entity] ?? match;
  });
}

/**
 * Turn `word/document.xml` into readable lines. Each paragraph becomes one
 * line; non-default layout gets a bracketed prefix and real tab characters
 * become a ` <TAB> ` marker. Empty paragraphs stay as blank lines because
 * vertical spacing is part of the letter mark scheme.
 */
export function extractDocxText(xml: string): string {
  const paragraphs = xml.match(/<w:p\b[^>]*\/>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/g) ?? [];
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (para.endsWith('/>')) {
      lines.push('');
      continue;
    }

    let prefix = '';
    const jc = para.match(/<w:jc\b[^>]*\bw:val="([^"]+)"/);
    if (jc) {
      if (jc[1] === 'center') prefix = '[center] ';
      else if (jc[1] === 'right') prefix = '[right] ';
      else if (jc[1] === 'both' || jc[1] === 'justify') prefix = '[justify] ';
    }
    if (!prefix && /<w:ind\b[^>]*\bw:firstLine(?:Chars)?="[1-9]/.test(para)) {
      prefix = '[indent] ';
    }

    let text = '';
    const tokenRe =
      /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*(?:\/>|><\/w:tab>)|<w:br\b[^>]*(?:\/>|><\/w:br>)/g;
    let token: RegExpExecArray | null;
    while ((token = tokenRe.exec(para)) !== null) {
      if (token[1] !== undefined) {
        text += decodeXmlEntities(token[1] ?? '');
      } else if (token[0].startsWith('<w:tab')) {
        text += ' <TAB> ';
      } else {
        text += '\n';
      }
    }
    lines.push((prefix + text).replace(/[ \t]+$/g, ''));
  }
  return lines.join('\n');
}

function cappedText(text: string, notes: string[]): string {
  const normalized = text.replace(/\r\n/g, '\n');
  if (normalized.length <= MAX_EXTRACTED_CHARS) return normalized;
  notes.push('The document text was truncated because it exceeded the review limit.');
  return normalized.slice(0, MAX_EXTRACTED_CHARS);
}

function extractDocx(bytes: Uint8Array): ExtractedDocument {
  try {
    const files = unzipSync(bytes, {
      filter: (file) => file.name === 'word/document.xml' && file.originalSize <= 2 * 1024 * 1024,
    });
    const entry = files['word/document.xml'];
    if (!entry) {
      return { kind: 'unreadable', notes: ['The .docx file has no readable document body.'] };
    }
    const notes: string[] = [
      'Layout markers include only direct paragraph formatting. Styles, font sizes, page geometry, and drawing positions require manual inspection.',
    ];
    const text = cappedText(extractDocxText(strFromU8(entry)), notes);
    if (!text.trim()) {
      return {
        kind: 'unreadable',
        notes: [
          'No extractable text was found in the .docx file; it may be a scanned image inside a document.',
        ],
      };
    }
    return { kind: 'text', text, notes };
  } catch {
    return {
      kind: 'unreadable',
      notes: ['The .docx file is corrupted or password-protected and could not be opened.'],
    };
  }
}

async function extractPdf(bytes: Uint8Array): Promise<ExtractedDocument> {
  let parser: import('pdf-parse').PDFParse | undefined;
  try {
    const { PDFParse } = await import('pdf-parse');
    parser = new PDFParse({ data: bytes.slice() });
    const result = await parser.getText({ first: 5 });
    const notes: string[] = [
      'PDF text extraction does not verify visual alignment, font sizes, or envelope geometry. Only the first five pages are reviewed.',
    ];
    const text = cappedText(result.pages.map((page) => page.text).join('\n'), notes);
    if (!text.trim()) {
      return {
        kind: 'unreadable',
        notes: ['The PDF has no selectable text (it may be a scan or photo of the document).'],
      };
    }
    return { kind: 'text', text, notes };
  } catch {
    return { kind: 'unreadable', notes: ['The PDF could not be parsed; it may be corrupted.'] };
  } finally {
    await parser?.destroy().catch(() => undefined);
  }
}

function extractImage(bytes: Uint8Array, filename: string, contentType: string): ExtractedDocument {
  const ext = extensionOf(filename);
  const ct = (contentType || '').trim().toLowerCase();
  const mediaType = IMAGE_MEDIA_TYPES[ext] ?? (ct.startsWith('image/') ? ct : 'image/png');
  return {
    kind: 'image',
    mediaType,
    notes: [],
  };
}

export async function extractSubmissionDocument(
  filename: string,
  contentType: string,
  bytes: Uint8Array,
): Promise<ExtractedDocument> {
  switch (detectKind(filename, contentType, bytes)) {
    case 'docx':
      return extractDocx(bytes);
    case 'pdf':
      return extractPdf(bytes);
    case 'image':
      return extractImage(bytes, filename, contentType);
    case 'doc':
      return {
        kind: 'unreadable',
        notes: [
          'Legacy .doc files cannot be read automatically; download and grade this file manually.',
        ],
      };
    default:
      return {
        kind: 'unreadable',
        notes: [`Unrecognized file type for "${filename || 'the submission'}"; grade it manually.`],
      };
  }
}
