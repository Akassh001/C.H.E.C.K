import * as fs from 'fs';

/**
 * Standalone BERT/DistilBERT-compatible WordPiece tokenizer.
 *
 * Deliberately has zero dependency on @xenova/transformers or any ONNX
 * runtime. Importing @xenova/transformers anywhere in this process — even
 * without calling it — corrupts onnxruntime-node's global execution
 * environment and crashes the process with "Ort::Exception: Specified
 * device is not supported" on the very first real session.run(). This
 * tokenizer exists so the app never has to import that package.
 *
 * Implements the standard two-stage BERT tokenization: basic tokenization
 * (lowercase, whitespace + punctuation splitting) followed by greedy
 * longest-match-first WordPiece subword tokenization, matching the
 * behavior of HuggingFace's BertTokenizer/DistilBertTokenizer for
 * uncased vocabularies.
 */
export class WordPieceTokenizer {
  private vocab = new Map<string, number>();
  private clsId = 101;
  private sepId = 102;
  private unkId = 100;
  private padId = 0;

  constructor(vocabPath: string) {
    const content = fs.readFileSync(vocabPath, 'utf-8');
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const token = lines[i].replace(/\r$/, '');
      if (token.length === 0 && i === lines.length - 1) continue; // trailing newline
      this.vocab.set(token, i);
    }
    this.clsId = this.vocab.get('[CLS]') ?? 101;
    this.sepId = this.vocab.get('[SEP]') ?? 102;
    this.unkId = this.vocab.get('[UNK]') ?? 100;
    this.padId = this.vocab.get('[PAD]') ?? 0;
  }

  get vocabSize(): number {
    return this.vocab.size;
  }

  /** Split into words, isolating punctuation as its own tokens (BasicTokenizer behavior). */
  private basicTokenize(text: string): string[] {
    const normalized = text.toLowerCase().trim();

    const tokens: string[] = [];
    let current = '';
    for (const ch of normalized) {
      if (/\s/.test(ch)) {
        if (current) { tokens.push(current); current = ''; }
      } else if (this.isPunctuation(ch)) {
        if (current) { tokens.push(current); current = ''; }
        tokens.push(ch);
      } else {
        current += ch;
      }
    }
    if (current) tokens.push(current);
    return tokens;
  }

  private isPunctuation(ch: string): boolean {
    const code = ch.codePointAt(0)!;
    // ASCII punctuation ranges, matching BERT's BasicTokenizer definition
    if ((code >= 33 && code <= 47) || (code >= 58 && code <= 64) ||
      (code >= 91 && code <= 96) || (code >= 123 && code <= 126)) {
      return true;
    }
    return /\p{P}/u.test(ch);
  }

  /** Greedy longest-match-first WordPiece on a single word. */
  private wordPiece(word: string): number[] {
    if (word.length > 100) return [this.unkId];

    const subTokens: number[] = [];
    let start = 0;
    while (start < word.length) {
      let end = word.length;
      let matchedId: number | null = null;
      while (start < end) {
        let substr = word.substring(start, end);
        if (start > 0) substr = '##' + substr;
        const id = this.vocab.get(substr);
        if (id !== undefined) {
          matchedId = id;
          break;
        }
        end--;
      }
      if (matchedId === null) return [this.unkId];
      subTokens.push(matchedId);
      start = end;
    }
    return subTokens;
  }

  /**
   * Tokenize text into fixed-length input_ids/attention_mask BigInt64Arrays,
   * matching HuggingFace `tokenizer(text, padding='max_length', truncation=True)`.
   */
  private encodeIds(text: string, maxLength: number): number[] {
    const ids: number[] = [this.clsId];
    for (const word of this.basicTokenize(text)) {
      if (ids.length >= maxLength - 1) break;
      for (const id of this.wordPiece(word)) {
        if (ids.length >= maxLength - 1) break;
        ids.push(id);
      }
    }
    ids.push(this.sepId);
    return ids;
  }

  encode(text: string, maxLength: number = 128): { inputIds: BigInt64Array; attentionMask: BigInt64Array } {
    const ids = this.encodeIds(text, maxLength);

    const inputIds = new BigInt64Array(maxLength);
    const attentionMask = new BigInt64Array(maxLength);
    for (let i = 0; i < maxLength; i++) {
      if (i < ids.length) {
        inputIds[i] = BigInt(ids[i]);
        attentionMask[i] = BigInt(1);
      } else {
        inputIds[i] = BigInt(this.padId);
        attentionMask[i] = BigInt(0);
      }
    }
    return { inputIds, attentionMask };
  }

  /**
   * Variable-length encode (no padding beyond the actual sequence) —
   * matches HuggingFace `tokenizer(text, padding=True, truncation=True)`
   * for a single (batch-of-1) input.
   */
  encodeVariable(text: string, maxLength: number): { inputIds: BigInt64Array; attentionMask: BigInt64Array } {
    const ids = this.encodeIds(text, maxLength);
    const inputIds = new BigInt64Array(ids.length);
    const attentionMask = new BigInt64Array(ids.length);
    for (let i = 0; i < ids.length; i++) {
      inputIds[i] = BigInt(ids[i]);
      attentionMask[i] = BigInt(1);
    }
    return { inputIds, attentionMask };
  }
}
