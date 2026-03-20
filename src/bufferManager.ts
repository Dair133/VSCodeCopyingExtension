export interface BufferEntry {
  functionName: string;
  sourceFile: string;
  sourceText: string;
}

export class BufferManager {
  private buffer: BufferEntry[] = [];

  append(entry: BufferEntry): void {
    this.buffer.push(entry);
  }

  remove(index: number): void {
    if (index >= 0 && index < this.buffer.length) {
      this.buffer.splice(index, 1);
    }
  }

  clear(): void {
    this.buffer = [];
  }

  getAll(): BufferEntry[] {
    return [...this.buffer];
  }

  getCombinedText(): string {
    return this.buffer.map((e) => e.sourceText).join("\n\n");
  }

  get length(): number {
    return this.buffer.length;
  }
}
