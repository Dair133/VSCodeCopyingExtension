import * as vscode from "vscode";

export interface FunctionSymbol {
  name: string;
  detail: string;
  lineNumber: number;
  range: vscode.Range;
}

export async function getFunctions(
  document: vscode.TextDocument
): Promise<FunctionSymbol[]> {
  // The language server may not be ready yet — retry a few times with backoff
  for (let attempt = 0; attempt < 5; attempt++) {
    const symbols = await vscode.commands.executeCommand<
      vscode.DocumentSymbol[]
    >("vscode.executeDocumentSymbolProvider", document.uri);

    if (symbols && symbols.length > 0) {
      const results: FunctionSymbol[] = [];
      collectFunctions(symbols, results);
      results.sort((a, b) => a.lineNumber - b.lineNumber);
      return results;
    }

    // Wait before retrying (200ms, 400ms, 800ms, 1600ms)
    if (attempt < 4) {
      await delay(200 * Math.pow(2, attempt));
    }
  }

  return [];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function collectFunctions(
  symbols: vscode.DocumentSymbol[],
  results: FunctionSymbol[]
): void {
  for (const symbol of symbols) {
    if (
      symbol.kind === vscode.SymbolKind.Function ||
      symbol.kind === vscode.SymbolKind.Method
    ) {
      results.push({
        name: symbol.name,
        detail: symbol.detail,
        lineNumber: symbol.range.start.line + 1,
        range: symbol.range,
      });
    }

    if (symbol.children && symbol.children.length > 0) {
      collectFunctions(symbol.children, results);
    }
  }
}
