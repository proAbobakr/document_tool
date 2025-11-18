import * as fs from 'fs';
import * as path from 'path';
import { GitService } from '../git/git-service';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';

export interface SearchResult {
  type: 'file' | 'commit' | 'function' | 'content';
  path: string;
  line?: number;
  content: string;
  match: string;
  context?: string;
}

export interface FunctionInfo {
  name: string;
  file: string;
  line: number;
  type: 'function' | 'method' | 'class';
  code: string;
}

export class SearchEngine {
  private projectPath: string;
  private gitService: GitService;

  constructor(projectPath: string) {
    this.projectPath = projectPath;
    this.gitService = new GitService(projectPath);
  }

  async search(query: string, options: {
    searchFiles?: boolean;
    searchCommits?: boolean;
    searchFunctions?: boolean;
    searchContent?: boolean;
    fileExtensions?: string[];
  } = {}): Promise<SearchResult[]> {
    const {
      searchFiles = true,
      searchCommits = true,
      searchFunctions = true,
      searchContent = true,
      fileExtensions = [],
    } = options;

    const results: SearchResult[] = [];

    // Search in file names
    if (searchFiles) {
      const fileResults = await this.searchInFiles(query, fileExtensions);
      results.push(...fileResults);
    }

    // Search in commits
    if (searchCommits) {
      const commitResults = await this.searchInCommits(query);
      results.push(...commitResults);
    }

    // Search in function names
    if (searchFunctions) {
      const functionResults = await this.searchFunctions(query);
      results.push(...functionResults);
    }

    // Search in file content
    if (searchContent) {
      const contentResults = await this.searchInContent(query, fileExtensions);
      results.push(...contentResults);
    }

    return results;
  }

  private async searchInFiles(query: string, extensions: string[]): Promise<SearchResult[]> {
    const results: SearchResult[] = [];
    const files = await this.listAllFiles(this.projectPath);

    const lowerQuery = query.toLowerCase();

    for (const file of files) {
      if (extensions.length > 0 && !extensions.some(ext => file.endsWith(ext))) {
        continue;
      }

      const fileName = path.basename(file);
      if (fileName.toLowerCase().includes(lowerQuery)) {
        results.push({
          type: 'file',
          path: file,
          content: fileName,
          match: fileName,
        });
      }
    }

    return results;
  }

  private async searchInCommits(query: string): Promise<SearchResult[]> {
    const results: SearchResult[] = [];

    try {
      const commits = await this.gitService.searchInCommits(query);

      for (const commit of commits) {
        results.push({
          type: 'commit',
          path: commit.hash,
          content: commit.message,
          match: commit.message,
          context: `Author: ${commit.author}, Date: ${commit.date}`,
        });
      }
    } catch (error) {
      console.error('Error searching commits:', error);
    }

    return results;
  }

  private async searchFunctions(query: string): Promise<SearchResult[]> {
    const results: SearchResult[] = [];
    const functions = await this.extractAllFunctions();

    const lowerQuery = query.toLowerCase();

    for (const func of functions) {
      if (func.name.toLowerCase().includes(lowerQuery)) {
        results.push({
          type: 'function',
          path: func.file,
          line: func.line,
          content: func.name,
          match: func.name,
          context: func.type,
        });
      }
    }

    return results;
  }

  private async searchInContent(query: string, extensions: string[]): Promise<SearchResult[]> {
    const results: SearchResult[] = [];
    const files = await this.listAllFiles(this.projectPath);

    const lowerQuery = query.toLowerCase();

    for (const file of files) {
      if (extensions.length > 0 && !extensions.some(ext => file.endsWith(ext))) {
        continue;
      }

      try {
        const content = await fs.promises.readFile(file, 'utf-8');
        const lines = content.split('\n');

        lines.forEach((line, index) => {
          if (line.toLowerCase().includes(lowerQuery)) {
            results.push({
              type: 'content',
              path: file,
              line: index + 1,
              content: line.trim(),
              match: query,
            });
          }
        });
      } catch (error) {
        // Skip files that can't be read
      }
    }

    return results;
  }

  private async extractAllFunctions(): Promise<FunctionInfo[]> {
    const functions: FunctionInfo[] = [];
    const files = await this.listAllFiles(this.projectPath);

    for (const file of files) {
      const ext = path.extname(file);

      if (['.js', '.jsx', '.ts', '.tsx'].includes(ext)) {
        const fileFunctions = await this.extractJavaScriptFunctions(file);
        functions.push(...fileFunctions);
      } else if (['.java', '.kt'].includes(ext)) {
        const fileFunctions = await this.extractJavaFunctions(file);
        functions.push(...fileFunctions);
      } else if (['.swift', '.m'].includes(ext)) {
        const fileFunctions = await this.extractSwiftFunctions(file);
        functions.push(...fileFunctions);
      }
    }

    return functions;
  }

  private async extractJavaScriptFunctions(file: string): Promise<FunctionInfo[]> {
    const functions: FunctionInfo[] = [];

    try {
      const content = await fs.promises.readFile(file, 'utf-8');
      const ast = acorn.parse(content, {
        ecmaVersion: 2020,
        sourceType: 'module',
        locations: true,
      });

      walk.simple(ast, {
        FunctionDeclaration(node: any) {
          if (node.id && node.loc) {
            functions.push({
              name: node.id.name,
              file,
              line: node.loc.start.line,
              type: 'function',
              code: content.substring(node.start, node.end),
            });
          }
        },
        MethodDefinition(node: any) {
          if (node.key && node.loc) {
            functions.push({
              name: node.key.name || node.key.value,
              file,
              line: node.loc.start.line,
              type: 'method',
              code: content.substring(node.start, node.end),
            });
          }
        },
        ClassDeclaration(node: any) {
          if (node.id && node.loc) {
            functions.push({
              name: node.id.name,
              file,
              line: node.loc.start.line,
              type: 'class',
              code: content.substring(node.start, node.end),
            });
          }
        },
      });
    } catch (error) {
      // Skip files with syntax errors
    }

    return functions;
  }

  private async extractJavaFunctions(file: string): Promise<FunctionInfo[]> {
    const functions: FunctionInfo[] = [];

    try {
      const content = await fs.promises.readFile(file, 'utf-8');
      const lines = content.split('\n');

      // Simple regex-based extraction for Java/Kotlin
      const functionRegex = /(?:public|private|protected|static|\s)+[\w<>\[\]]+\s+(\w+)\s*\([^)]*\)\s*(?:throws\s+[\w,\s]+)?\s*\{/g;
      const classRegex = /(?:public|private|protected)?\s*(?:abstract|final)?\s*(?:class|interface)\s+(\w+)/g;

      let match;
      while ((match = functionRegex.exec(content)) !== null) {
        const lineNumber = content.substring(0, match.index).split('\n').length;
        functions.push({
          name: match[1],
          file,
          line: lineNumber,
          type: 'function',
          code: lines[lineNumber - 1] || '',
        });
      }

      while ((match = classRegex.exec(content)) !== null) {
        const lineNumber = content.substring(0, match.index).split('\n').length;
        functions.push({
          name: match[1],
          file,
          line: lineNumber,
          type: 'class',
          code: lines[lineNumber - 1] || '',
        });
      }
    } catch (error) {
      // Skip files with errors
    }

    return functions;
  }

  private async extractSwiftFunctions(file: string): Promise<FunctionInfo[]> {
    const functions: FunctionInfo[] = [];

    try {
      const content = await fs.promises.readFile(file, 'utf-8');
      const lines = content.split('\n');

      // Simple regex-based extraction for Swift/Objective-C
      const functionRegex = /(?:func|@objc\s+func)\s+(\w+)\s*\(/g;
      const classRegex = /(?:class|struct|protocol)\s+(\w+)/g;

      let match;
      while ((match = functionRegex.exec(content)) !== null) {
        const lineNumber = content.substring(0, match.index).split('\n').length;
        functions.push({
          name: match[1],
          file,
          line: lineNumber,
          type: 'function',
          code: lines[lineNumber - 1] || '',
        });
      }

      while ((match = classRegex.exec(content)) !== null) {
        const lineNumber = content.substring(0, match.index).split('\n').length;
        functions.push({
          name: match[1],
          file,
          line: lineNumber,
          type: 'class',
          code: lines[lineNumber - 1] || '',
        });
      }
    } catch (error) {
      // Skip files with errors
    }

    return functions;
  }

  private async listAllFiles(dir: string, fileList: string[] = []): Promise<string[]> {
    try {
      const files = await fs.promises.readdir(dir);

      for (const file of files) {
        const filePath = path.join(dir, file);

        // Skip common directories
        if (['node_modules', '.git', 'build', 'dist', '.gradle', 'DerivedData', '.idea'].includes(file)) {
          continue;
        }

        try {
          const stat = await fs.promises.stat(filePath);

          if (stat.isDirectory()) {
            await this.listAllFiles(filePath, fileList);
          } else {
            fileList.push(filePath);
          }
        } catch {
          // Skip files/dirs that can't be accessed
        }
      }
    } catch (error) {
      console.error('Error listing files:', error);
    }

    return fileList;
  }
}
