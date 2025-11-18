import * as fs from 'fs';
import * as path from 'path';
import { AIManager } from '../ai/ai-manager';
import { DocumentationRequest, AIMessage } from '../ai/types';
import { ProjectInfo } from '../project/project-detector';

export interface DocumentationResult {
  fileName: string;
  filePath: string;
  documentation: string;
  summary: string;
  functions: FunctionDoc[];
  classes: ClassDoc[];
}

export interface FunctionDoc {
  name: string;
  description: string;
  parameters: ParameterDoc[];
  returns: string;
  examples?: string;
}

export interface ClassDoc {
  name: string;
  description: string;
  methods: FunctionDoc[];
  properties: PropertyDoc[];
}

export interface ParameterDoc {
  name: string;
  type: string;
  description: string;
}

export interface PropertyDoc {
  name: string;
  type: string;
  description: string;
}

export class DocumentationGenerator {
  private aiManager: AIManager;
  private projectInfo?: ProjectInfo;

  constructor(aiManager: AIManager, projectInfo?: ProjectInfo) {
    this.aiManager = aiManager;
    this.projectInfo = projectInfo;
  }

  async generateFileDocumentation(filePath: string): Promise<DocumentationResult> {
    const code = await fs.promises.readFile(filePath, 'utf-8');
    const fileName = path.basename(filePath);
    const fileExt = path.extname(filePath);

    const prompt = this.buildDocumentationPrompt(code, fileName, fileExt);
    const messages: AIMessage[] = [
      {
        role: 'system',
        content: 'You are an expert code documentation generator. Generate clear, comprehensive documentation for the provided code.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ];

    const response = await this.aiManager.generateCompletion(messages);

    return this.parseDocumentation(response.content, fileName, filePath);
  }

  async generateProjectDocumentation(projectPath: string): Promise<{
    overview: string;
    files: DocumentationResult[];
    architecture: string;
  }> {
    const files = await this.getSourceFiles(projectPath);
    const fileResults: DocumentationResult[] = [];

    // Generate documentation for each file
    for (const file of files.slice(0, 50)) { // Limit to prevent overwhelming
      try {
        const doc = await this.generateFileDocumentation(file);
        fileResults.push(doc);
      } catch (error) {
        console.error(`Error documenting ${file}:`, error);
      }
    }

    // Generate project overview
    const overview = await this.generateProjectOverview(fileResults);
    const architecture = await this.generateArchitectureDoc(fileResults);

    return {
      overview,
      files: fileResults,
      architecture,
    };
  }

  private buildDocumentationPrompt(code: string, fileName: string, fileExt: string): string {
    const projectContext = this.projectInfo
      ? `Project Type: ${this.projectInfo.type}\nFramework: ${this.projectInfo.framework || 'N/A'}\nLanguage: ${this.projectInfo.language.join(', ')}`
      : '';

    return `
Generate comprehensive documentation for the following code file.

File: ${fileName}
${projectContext}

Code:
\`\`\`${fileExt.replace('.', '')}
${code}
\`\`\`

Please provide documentation in the following JSON format:
{
  "summary": "Brief overview of what this file does",
  "documentation": "Detailed documentation in markdown format",
  "functions": [
    {
      "name": "functionName",
      "description": "What the function does",
      "parameters": [
        {
          "name": "paramName",
          "type": "paramType",
          "description": "parameter description"
        }
      ],
      "returns": "What the function returns",
      "examples": "Code examples if applicable"
    }
  ],
  "classes": [
    {
      "name": "ClassName",
      "description": "What the class does",
      "properties": [
        {
          "name": "propName",
          "type": "propType",
          "description": "property description"
        }
      ],
      "methods": [... same as functions ...]
    }
  ]
}

Focus on:
1. Clear, concise descriptions
2. Purpose and functionality
3. Input/output specifications
4. Usage examples where helpful
5. Important implementation details
`.trim();
  }

  private parseDocumentation(
    aiResponse: string,
    fileName: string,
    filePath: string
  ): DocumentationResult {
    try {
      // Try to extract JSON from the response
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          fileName,
          filePath,
          documentation: parsed.documentation || aiResponse,
          summary: parsed.summary || '',
          functions: parsed.functions || [],
          classes: parsed.classes || [],
        };
      }
    } catch (error) {
      console.error('Error parsing AI response:', error);
    }

    // Fallback if JSON parsing fails
    return {
      fileName,
      filePath,
      documentation: aiResponse,
      summary: aiResponse.split('\n')[0] || '',
      functions: [],
      classes: [],
    };
  }

  private async generateProjectOverview(files: DocumentationResult[]): Promise<string> {
    const summaries = files.map(f => `- ${f.fileName}: ${f.summary}`).join('\n');

    const messages: AIMessage[] = [
      {
        role: 'system',
        content: 'You are an expert technical writer creating project documentation.',
      },
      {
        role: 'user',
        content: `Generate a comprehensive project overview based on these file summaries:\n\n${summaries}\n\nProject Info: ${JSON.stringify(this.projectInfo)}\n\nCreate a markdown document that explains the project's purpose, structure, and key components.`,
      },
    ];

    const response = await this.aiManager.generateCompletion(messages);
    return response.content;
  }

  private async generateArchitectureDoc(files: DocumentationResult[]): Promise<string> {
    const fileStructure = files
      .map(f => `${f.fileName} (${f.functions.length} functions, ${f.classes.length} classes)`)
      .join('\n');

    const messages: AIMessage[] = [
      {
        role: 'system',
        content: 'You are a software architect documenting system architecture.',
      },
      {
        role: 'user',
        content: `Based on this file structure, create an architecture documentation:\n\n${fileStructure}\n\nDescribe:\n1. Overall architecture pattern\n2. Key components and their relationships\n3. Data flow\n4. Design patterns used`,
      },
    ];

    const response = await this.aiManager.generateCompletion(messages);
    return response.content;
  }

  private async getSourceFiles(dir: string, fileList: string[] = []): Promise<string[]> {
    const files = await fs.promises.readdir(dir);

    for (const file of files) {
      const filePath = path.join(dir, file);

      if (['node_modules', '.git', 'build', 'dist'].includes(file)) {
        continue;
      }

      const stat = await fs.promises.stat(filePath);

      if (stat.isDirectory()) {
        await this.getSourceFiles(filePath, fileList);
      } else {
        const ext = path.extname(file);
        if (['.js', '.ts', '.jsx', '.tsx', '.java', '.kt', '.swift', '.m', '.py'].includes(ext)) {
          fileList.push(filePath);
        }
      }
    }

    return fileList;
  }

  async exportDocumentation(
    docs: { overview: string; files: DocumentationResult[]; architecture: string },
    outputPath: string
  ): Promise<void> {
    const markdown = this.generateMarkdown(docs);
    await fs.promises.writeFile(path.join(outputPath, 'DOCUMENTATION.md'), markdown);

    // Export individual file docs
    const docsDir = path.join(outputPath, 'docs');
    await fs.promises.mkdir(docsDir, { recursive: true });

    for (const file of docs.files) {
      const docPath = path.join(docsDir, `${file.fileName}.md`);
      await fs.promises.writeFile(docPath, file.documentation);
    }
  }

  private generateMarkdown(docs: {
    overview: string;
    files: DocumentationResult[];
    architecture: string;
  }): string {
    let md = '# Project Documentation\n\n';
    md += '## Overview\n\n';
    md += docs.overview + '\n\n';
    md += '## Architecture\n\n';
    md += docs.architecture + '\n\n';
    md += '## Files\n\n';

    for (const file of docs.files) {
      md += `### ${file.fileName}\n\n`;
      md += `${file.summary}\n\n`;
      md += `[View detailed documentation](./docs/${file.fileName}.md)\n\n`;
    }

    return md;
  }
}
