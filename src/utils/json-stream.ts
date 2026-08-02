export class JsonStringFieldExtractor {
  private prefix = "";
  private started = false;
  private ended = false;
  private escaping = false;
  private unicodeDigits: string | null = null;
  private pendingHighSurrogate: number | undefined;

  constructor(
    private readonly fieldName: string,
    private readonly onText: (text: string) => void,
  ) {}

  push(chunk: string) {
    if (this.ended) return;

    let source = chunk;
    if (!this.started) {
      this.prefix += chunk;
      const fieldStart = new RegExp(`"${this.fieldName}"\\s*:\\s*"`).exec(this.prefix);
      if (!fieldStart) {
        this.prefix = this.prefix.slice(-128);
        return;
      }
      this.started = true;
      source = this.prefix.slice(fieldStart.index + fieldStart[0].length);
      this.prefix = "";
    }

    for (const character of source) this.readCharacter(character);
  }

  finish() {
    this.flushHighSurrogate();
  }

  private readCharacter(character: string) {
    if (this.ended) return;

    if (this.unicodeDigits !== null) {
      this.unicodeDigits += character;
      if (this.unicodeDigits.length === 4) {
        const codeUnit = Number.parseInt(this.unicodeDigits, 16);
        this.unicodeDigits = null;
        this.emitCodeUnit(codeUnit);
      }
      return;
    }

    if (this.escaping) {
      this.escaping = false;
      const escapes: Record<string, string> = {
        '"': '"',
        "\\": "\\",
        "/": "/",
        b: "\b",
        f: "\f",
        n: "\n",
        r: "\r",
        t: "\t",
      };
      if (character === "u") {
        this.unicodeDigits = "";
      } else if (character in escapes) {
        this.flushHighSurrogate();
        this.emitText(escapes[character]);
      }
      return;
    }

    if (character === "\\") {
      this.escaping = true;
    } else if (character === '"') {
      this.ended = true;
      this.flushHighSurrogate();
    } else {
      this.flushHighSurrogate();
      this.emitText(character);
    }
  }

  private emitCodeUnit(codeUnit: number) {
    if (codeUnit >= 0xd800 && codeUnit <= 0xdbff) {
      this.flushHighSurrogate();
      this.pendingHighSurrogate = codeUnit;
      return;
    }
    if (codeUnit >= 0xdc00 && codeUnit <= 0xdfff && this.pendingHighSurrogate !== undefined) {
      const codePoint = 0x10000 + (this.pendingHighSurrogate - 0xd800) * 0x400 + (codeUnit - 0xdc00);
      this.pendingHighSurrogate = undefined;
      this.emitText(String.fromCodePoint(codePoint));
      return;
    }
    this.flushHighSurrogate();
    this.emitText(String.fromCharCode(codeUnit));
  }

  private flushHighSurrogate() {
    if (this.pendingHighSurrogate !== undefined) {
      this.emitText(String.fromCharCode(this.pendingHighSurrogate));
      this.pendingHighSurrogate = undefined;
    }
  }

  private emitText(text: string) {
    this.onText(text);
  }
}
