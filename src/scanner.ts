import * as vscode from "vscode";
import { SorryEntry } from "./parser";

const DECL_RE = /^\s*(?:@\[[^\]]*\]\s*)*(?:noncomputable\s+|private\s+|protected\s+|partial\s+|nonrec\s+|unsafe\s+)*(theorem|lemma|def|abbrev|instance|structure|inductive|class|opaque|axiom|example)\s+([A-Za-z_][\w.']*)/;
const NS_RE = /^\s*namespace\s+([A-Za-z_][\w.']*)/;
const END_RE = /^\s*end\s+([A-Za-z_][\w.']*)\s*$/;
// A lexical approximation, not a Lean parser or a kernel proof check.
// Preserve line/column alignment while masking nested comments, strings and quoted names.
const SORRY_RE = /(?<![\p{L}\p{N}_'.])sorry(?![\p{L}\p{N}_'])/u;
export function codeLines(lines: string[]): string[] {
  let depth = 0, string = false, quotedName = false;
  return lines.map(line => {
    let out = "", i = 0;
    while (i < line.length) {
      const pair = line.slice(i, i + 2), ch = line[i]!;
      if (depth > 0) {
        if (pair === "/-") { depth++; out += "  "; i += 2; }
        else if (pair === "-/") { depth--; out += "  "; i += 2; }
        else { out += " "; i++; }
      } else if (string) {
        if (ch === "\\" && i + 1 < line.length) { out += "  "; i += 2; }
        else { if (ch === '"') string = false; out += " "; i++; }
      } else if (quotedName) {
        if (ch === "»") quotedName = false;
        out += " "; i++;
      } else if (pair === "--") {
        out += " ".repeat(line.length - i); break;
      } else if (pair === "/-") {
        depth++; out += "  "; i += 2;
      } else if (ch === '"') {
        string = true; out += " "; i++;
      } else if (ch === "«") {
        quotedName = true; out += " "; i++;
      } else { out += ch; i++; }
    }
    return out;
  });
}
export function containsSorry(code: string): boolean { return SORRY_RE.test(code); }

// Scan lines of a Lean source, producing (namespace-aware) decl names with
// line numbers and the keyword that introduced them (theorem / def / …).
export function scanLinesForDecls(lines: string[]): { name: string; line: number; keyword: string }[] {
  const out: { name: string; line: number; keyword: string }[] = [];
  const nsStack: string[] = [];
  const cleaned = codeLines(lines);
  for (let i = 0; i < lines.length; i++) {
    const line = cleaned[i]!;
    const ns = NS_RE.exec(line);
    if (ns) { nsStack.push(ns[1]!); continue; }
    const e = END_RE.exec(line);
    if (e) {
      const last = nsStack[nsStack.length - 1];
      if (last && (last === e[1] || last.endsWith(`.${e[1]}`))) nsStack.pop();
      continue;
    }
    const m = DECL_RE.exec(line);
    if (m) {
      const keyword = m[1]!;
      const local = m[2]!;
      const fq = nsStack.length ? `${nsStack.join(".")}.${local}` : local;
      out.push({ name: fq, line: i + 1, keyword });
    }
  }
  return out;
}

export function scanFileForDecls(doc: vscode.TextDocument): { name: string; line: number }[] {
  const lines: string[] = [];
  for (let i = 0; i < doc.lineCount; i++) lines.push(doc.lineAt(i).text);
  return scanLinesForDecls(lines);
}

// Scan a Lean source (as lines) for sorries, returning for each sorry the
// fully-qualified enclosing declaration name (or undefined if before any decl).
export function scanLinesForSorriesWithDecl(
  lines: string[],
): { line: number; decl?: string }[] {
  const decls = scanLinesForDecls(lines);
  const out: { line: number; decl?: string }[] = [];
  const cleaned = codeLines(lines);
  for (let i = 0; i < lines.length; i++) {
    if (!containsSorry(cleaned[i]!)) continue;
    // Find decl whose line is ≤ current line.
    let decl: string | undefined;
    for (const d of decls) {
      if (d.line <= i + 1) decl = d.name;
      else break;
    }
    out.push({ line: i + 1, decl });
  }
  return out;
}

// Simple, reliable scan: every line containing `sorry` (as a word) that isn't a comment.
// Captures `sorry`, `:= sorry`, `exact sorry`, `· sorry`, etc. Skips `--` line comments.
export function scanFileForSorries(doc: vscode.TextDocument): SorryEntry[] {
  const lines = Array.from({length: doc.lineCount}, (_, i) => doc.lineAt(i).text);
  return scanLinesForSorriesWithDecl(lines).map(({line}) => ({
    name: lines[line - 1]!.trim().slice(0, 80) || "sorry",
    file: doc.uri.fsPath, line,
  }));
}
