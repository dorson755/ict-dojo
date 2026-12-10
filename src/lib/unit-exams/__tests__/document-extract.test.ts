import { zipSync, strToU8 } from 'fflate';
import {
  extractDocxText,
  extractSubmissionDocument,
  MAX_EXTRACTED_CHARS,
} from '../document-extract';

const docx = (xml: string) => zipSync({ 'word/document.xml': strToU8(xml) });

it('extracts paragraph alignment, actual tabs, breaks and XML entities', () => {
  const xml =
    '<w:document><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>A &amp; B</w:t><w:tab/><w:t>&#65;</w:t><w:br/><w:t>Line two</w:t></w:r></w:p><w:p/><w:p><w:pPr><w:ind w:firstLine="720"/></w:pPr><w:r><w:t>Indented</w:t></w:r></w:p></w:document>';
  expect(extractDocxText(xml)).toBe('[center] A & B <TAB> A\nLine two\n\n[indent] Indented');
});
it('reads real DOCX ZIP data and reports formatting limitations', async () => {
  const result = await extractSubmissionDocument(
    'letter.docx',
    '',
    docx('<w:p><w:r><w:t>Dear Sir or Madam</w:t></w:r></w:p>'),
  );
  expect(result.kind).toBe('text');
  expect(result.text).toBe('Dear Sir or Madam');
  expect(result.notes.join(' ')).toContain('manual inspection');
});
it('caps extracted text and warns about truncation', async () => {
  const result = await extractSubmissionDocument(
    'letter.docx',
    '',
    docx(`<w:p><w:r><w:t>${'a'.repeat(13000)}</w:t></w:r></w:p>`),
  );
  expect(result.text?.length).toBe(MAX_EXTRACTED_CHARS);
  expect(result.notes.join(' ')).toContain('truncated');
});
it('rejects oversized decompressed document bodies', async () => {
  const result = await extractSubmissionDocument(
    'letter.docx',
    '',
    docx('a'.repeat(2 * 1024 * 1024 + 1)),
  );
  expect(result.kind).toBe('unreadable');
});
it.each(['broken.docx', 'legacy.doc', 'unknown.bin'])(
  'flags %s for manual review',
  async (name) => {
    expect((await extractSubmissionDocument(name, '', strToU8('bad data'))).kind).toBe(
      'unreadable',
    );
  },
);
it('does not retain image payloads for a text-only model', async () => {
  const result = await extractSubmissionDocument(
    'envelope.png',
    'image/png',
    new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
  );
  expect(result.kind).toBe('image');
  expect(result).not.toHaveProperty('base64');
});
it('handles out-of-range XML entities without crashing', () => {
  expect(extractDocxText('<w:p><w:r><w:t>&#9999999999;</w:t></w:r></w:p>')).toContain(
    '&#9999999999;',
  );
});
