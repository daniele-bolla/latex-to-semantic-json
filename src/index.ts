import { parse } from '@unified-latex/unified-latex-util-parse';
import type * as Ast from '@unified-latex/unified-latex-types';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { toString } from '@unified-latex/unified-latex-util-to-string';

// Define the structure for our semantic JSON nodes
interface SemanticNode {
  type: string;
  content?: string | SemanticNode[];
  [key: string]: any;
}

function extractText(nodes: any[]): string {
    return toString(nodes);
}

// Main traversal function to build the semantic tree
function astToSemanticJson(nodes: any[]): SemanticNode[] {
  const jsonTree: SemanticNode[] = [];
  const sectionStack: SemanticNode[] = [];
  let paragraphBuffer: any[] = [];

  const flushParagraph = () => {
    if (paragraphBuffer.length > 0) {
      const content = extractText(paragraphBuffer).trim();
      if (content) {
        const parent = sectionStack.length > 0 ? sectionStack[sectionStack.length - 1] : null;
        const destination = parent && Array.isArray(parent.content) ? parent.content : jsonTree;
        destination.push({ type: 'paragraph', content });
      }
      paragraphBuffer = [];
    }
  };

  let i = 0;
  while (i < nodes.length) {
    const node = nodes[i];

    if (node.type === 'macro' && node.content) {
      const macroName = node.content;

      if ( (macroName === 'section' || macroName === 'subsection' || macroName === 'subsubsection') && node.args && node.args.length > 3 ) {
        flushParagraph();
        const level = macroName === 'section' ? 1 : macroName === 'subsection' ? 2 : 3;
        const newSection: SemanticNode = {
          type: macroName,
          title: extractText(node.args[3].content),
          level,
          content: [],
        };

        while (sectionStack.length > 0 && level <= (sectionStack[sectionStack.length - 1].level || 0)) {
          sectionStack.pop();
        }

        const parent = sectionStack.length > 0 ? sectionStack[sectionStack.length - 1] : null;
        const destination = parent && Array.isArray(parent.content) ? parent.content : jsonTree;
        destination.push(newSection);
        sectionStack.push(newSection);

      } else if ( (macroName === 'title' || macroName === 'author' || macroName === 'date') && node.args && node.args.length > 1 ) {
        flushParagraph();
        jsonTree.push({ type: macroName, content: extractText(node.args[1].content) });
      } else if (macroName === 'maketitle') {
        flushParagraph();
        jsonTree.push({ type: 'maketitle' });
      }
    } else if (node.type === 'environment' && node.env === 'document') {
      flushParagraph();
      const documentContent = astToSemanticJson(node.content);
      jsonTree.push(...documentContent);
    } else if (node.type === 'parbreak') {
      flushParagraph();
    } else {
        paragraphBuffer.push(node)
    }

    i++;
  }

  flushParagraph();
  return jsonTree;
}

export function latexToJson(latexContent: string): any {
  const ast = parse(latexContent);
  const semanticTree = astToSemanticJson(ast.content);

  const document: any = { type: 'document', metadata: {}, content: [] };

  for (const node of semanticTree) {
    if (['title', 'author', 'date'].includes(node.type)) {
      document.metadata[node.type] = node.content;
    } else if (node.type !== 'maketitle') {
      document.content.push(node);
    }
  }

  return document;
}

// --- Execution ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('Running latexToJson...');
const texFilePath = path.resolve(__dirname, '../data/example.tex');
const latexContent = fs.readFileSync(texFilePath, 'utf-8');
const jsonOutput = latexToJson(latexContent);

console.log(JSON.stringify(jsonOutput, null, 2));
