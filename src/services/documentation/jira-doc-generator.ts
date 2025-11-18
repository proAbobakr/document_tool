import * as fs from 'fs';
import * as path from 'path';
import { GitService, GitCommit } from '../git/git-service';
import { JiraService, JiraTicket } from '../jira/jira-service';
import { AIManager } from '../ai/ai-manager';
import { AIMessage } from '../ai/types';

export interface JiraDocumentationConfig {
  projectPath: string;
  outputPath: string;
  includeCodeDiff: boolean;
  includeHistory: boolean;
  generateSummary: boolean;
  dateRange?: {
    start: string;
    end: string;
  };
}

export interface JiraTicketDocumentation {
  ticket: JiraTicket;
  commits: GitCommit[];
  codeChanges: CodeChange[];
  summary: string;
  impact: string;
  filesAffected: string[];
}

export interface CodeChange {
  file: string;
  commit: GitCommit;
  diff?: string;
  description: string;
}

export class JiraDocumentationGenerator {
  private gitService: GitService;
  private jiraService: JiraService;
  private aiManager?: AIManager;

  constructor(
    projectPath: string,
    jiraService: JiraService,
    aiManager?: AIManager
  ) {
    this.gitService = new GitService(projectPath);
    this.jiraService = jiraService;
    this.aiManager = aiManager;
  }

  /**
   * Generate documentation for all JIRA tickets found in commit history
   */
  async generateAllTicketDocumentation(
    config: JiraDocumentationConfig
  ): Promise<JiraTicketDocumentation[]> {
    const commits = await this.gitService.getCommits(500);
    const ticketCommitsMap = await this.gitService.getCommitsByJiraTicket();

    const documentations: JiraTicketDocumentation[] = [];

    for (const [ticketKey, ticketCommits] of ticketCommitsMap.entries()) {
      try {
        const doc = await this.generateTicketDocumentation(
          ticketKey,
          ticketCommits,
          config
        );
        if (doc) {
          documentations.push(doc);
        }
      } catch (error) {
        console.error(`Error generating documentation for ${ticketKey}:`, error);
      }
    }

    return documentations;
  }

  /**
   * Generate documentation for a specific JIRA ticket
   */
  async generateTicketDocumentation(
    ticketKey: string,
    commits: GitCommit[],
    config: JiraDocumentationConfig
  ): Promise<JiraTicketDocumentation | null> {
    // Fetch ticket from JIRA
    const ticket = await this.jiraService.getTicket(ticketKey);
    if (!ticket) {
      console.warn(`Could not fetch JIRA ticket: ${ticketKey}`);
      return null;
    }

    // Get all files affected by this ticket
    const filesAffected = Array.from(
      new Set(commits.flatMap(commit => commit.files))
    );

    // Analyze code changes
    const codeChanges = await this.analyzeCodeChanges(commits, config);

    // Generate AI summary if available
    let summary = '';
    let impact = '';

    if (this.aiManager) {
      const aiAnalysis = await this.generateAISummary(ticket, commits, codeChanges);
      summary = aiAnalysis.summary;
      impact = aiAnalysis.impact;
    } else {
      summary = this.generateBasicSummary(ticket, commits);
      impact = this.generateBasicImpact(commits, filesAffected);
    }

    return {
      ticket,
      commits,
      codeChanges,
      summary,
      impact,
      filesAffected,
    };
  }

  /**
   * Analyze code changes from commits
   */
  private async analyzeCodeChanges(
    commits: GitCommit[],
    config: JiraDocumentationConfig
  ): Promise<CodeChange[]> {
    const changes: CodeChange[] = [];

    for (const commit of commits) {
      for (const file of commit.files) {
        const change: CodeChange = {
          file,
          commit,
          description: commit.message,
        };

        // Optionally get diff
        if (config.includeCodeDiff) {
          try {
            const diffs = await this.gitService.getDiff(file);
            if (diffs.length > 0) {
              change.diff = diffs[0].changes;
            }
          } catch (error) {
            console.error(`Error getting diff for ${file}:`, error);
          }
        }

        changes.push(change);
      }
    }

    return changes;
  }

  /**
   * Generate AI-powered summary and impact analysis
   */
  private async generateAISummary(
    ticket: JiraTicket,
    commits: GitCommit[],
    codeChanges: CodeChange[]
  ): Promise<{ summary: string; impact: string }> {
    if (!this.aiManager) {
      return { summary: '', impact: '' };
    }

    const commitDetails = commits
      .map(c => `- [${c.hash.substring(0, 7)}] ${c.message} (${c.author})`)
      .join('\n');

    const filesChanged = Array.from(new Set(commits.flatMap(c => c.files))).join(
      '\n'
    );

    const prompt = `
Analyze the following JIRA ticket and its associated code changes:

**JIRA Ticket: ${ticket.key}**
- Summary: ${ticket.summary}
- Description: ${ticket.description}
- Status: ${ticket.status}
- Type: ${ticket.issueType}

**Commits (${commits.length}):**
${commitDetails}

**Files Changed (${codeChanges.length}):**
${filesChanged}

Please provide:
1. A comprehensive summary of what was implemented/fixed
2. The technical impact and scope of changes

Format your response as JSON:
{
  "summary": "Detailed summary of the implementation",
  "impact": "Analysis of the technical impact and scope"
}
`.trim();

    const messages: AIMessage[] = [
      {
        role: 'system',
        content:
          'You are a technical documentation expert. Analyze JIRA tickets and code changes to create clear, comprehensive documentation.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ];

    try {
      const response = await this.aiManager.generateCompletion(messages);
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          summary: parsed.summary || '',
          impact: parsed.impact || '',
        };
      }
    } catch (error) {
      console.error('Error generating AI summary:', error);
    }

    return { summary: '', impact: '' };
  }

  /**
   * Generate basic summary without AI
   */
  private generateBasicSummary(ticket: JiraTicket, commits: GitCommit[]): string {
    return `**${ticket.key}: ${ticket.summary}**

${ticket.description}

**Status:** ${ticket.status}
**Type:** ${ticket.issueType}
**Priority:** ${ticket.priority}

This ticket involved ${commits.length} commit(s) by ${
      new Set(commits.map(c => c.author)).size
    } author(s).`;
  }

  /**
   * Generate basic impact analysis without AI
   */
  private generateBasicImpact(commits: GitCommit[], files: string[]): string {
    const filesByType = new Map<string, number>();

    for (const file of files) {
      const ext = path.extname(file);
      filesByType.set(ext, (filesByType.get(ext) || 0) + 1);
    }

    const typesSummary = Array.from(filesByType.entries())
      .map(([ext, count]) => `${count} ${ext || 'no extension'} file(s)`)
      .join(', ');

    return `This ticket affected ${files.length} file(s) across ${commits.length} commit(s).

**Files by type:** ${typesSummary}

**Authors involved:** ${Array.from(new Set(commits.map(c => c.author))).join(', ')}`;
  }

  /**
   * Export documentation as markdown
   */
  async exportAsMarkdown(
    documentation: JiraTicketDocumentation[],
    outputPath: string
  ): Promise<void> {
    // Create output directory
    await fs.promises.mkdir(outputPath, { recursive: true });

    // Generate index file
    const indexMd = this.generateIndexMarkdown(documentation);
    await fs.promises.writeFile(
      path.join(outputPath, 'JIRA_DOCUMENTATION.md'),
      indexMd
    );

    // Generate individual ticket documentation
    for (const doc of documentation) {
      const ticketMd = this.generateTicketMarkdown(doc);
      const filename = `${doc.ticket.key.replace('/', '-')}.md`;
      await fs.promises.writeFile(path.join(outputPath, filename), ticketMd);
    }

    console.log(`Documentation exported to ${outputPath}`);
  }

  /**
   * Generate index markdown
   */
  private generateIndexMarkdown(documentation: JiraTicketDocumentation[]): string {
    let md = '# JIRA Ticket Documentation\n\n';
    md += `Generated on ${new Date().toISOString()}\n\n`;
    md += `Total tickets: ${documentation.length}\n\n`;

    md += '## Tickets\n\n';

    const byStatus = new Map<string, JiraTicketDocumentation[]>();
    for (const doc of documentation) {
      if (!byStatus.has(doc.ticket.status)) {
        byStatus.set(doc.ticket.status, []);
      }
      byStatus.get(doc.ticket.status)!.push(doc);
    }

    for (const [status, docs] of byStatus.entries()) {
      md += `### ${status} (${docs.length})\n\n`;

      for (const doc of docs) {
        md += `- [${doc.ticket.key}](./${doc.ticket.key.replace('/', '-')}.md): ${
          doc.ticket.summary
        }\n`;
        md += `  - Commits: ${doc.commits.length}\n`;
        md += `  - Files: ${doc.filesAffected.length}\n\n`;
      }
    }

    return md;
  }

  /**
   * Generate ticket-specific markdown
   */
  private generateTicketMarkdown(doc: JiraTicketDocumentation): string {
    let md = `# ${doc.ticket.key}: ${doc.ticket.summary}\n\n`;

    md += '## Ticket Information\n\n';
    md += `- **Status:** ${doc.ticket.status}\n`;
    md += `- **Type:** ${doc.ticket.issueType}\n`;
    md += `- **Priority:** ${doc.ticket.priority}\n`;
    md += `- **Assignee:** ${doc.ticket.assignee}\n`;
    md += `- **Reporter:** ${doc.ticket.reporter}\n`;
    md += `- **Created:** ${doc.ticket.created}\n`;
    md += `- **Updated:** ${doc.ticket.updated}\n\n`;

    if (doc.ticket.labels.length > 0) {
      md += `**Labels:** ${doc.ticket.labels.join(', ')}\n\n`;
    }

    md += '## Description\n\n';
    md += doc.ticket.description + '\n\n';

    md += '## Summary\n\n';
    md += doc.summary + '\n\n';

    md += '## Impact\n\n';
    md += doc.impact + '\n\n';

    md += '## Commits\n\n';
    for (const commit of doc.commits) {
      md += `### ${commit.hash.substring(0, 7)} - ${commit.message}\n\n`;
      md += `- **Author:** ${commit.author}\n`;
      md += `- **Date:** ${commit.date}\n`;
      md += `- **Files Changed:** ${commit.files.length}\n\n`;

      if (commit.files.length > 0) {
        md += '**Files:**\n';
        for (const file of commit.files) {
          md += `- ${file}\n`;
        }
        md += '\n';
      }
    }

    md += '## Files Affected\n\n';
    for (const file of doc.filesAffected) {
      md += `- ${file}\n`;
    }
    md += '\n';

    md += '## Code Changes\n\n';
    const changesByFile = new Map<string, CodeChange[]>();
    for (const change of doc.codeChanges) {
      if (!changesByFile.has(change.file)) {
        changesByFile.set(change.file, []);
      }
      changesByFile.get(change.file)!.push(change);
    }

    for (const [file, changes] of changesByFile.entries()) {
      md += `### ${file}\n\n`;
      md += `Modified in ${changes.length} commit(s):\n\n`;

      for (const change of changes) {
        md += `- **${change.commit.hash.substring(0, 7)}:** ${
          change.description
        }\n`;
      }
      md += '\n';
    }

    return md;
  }

  /**
   * Generate summary report for a date range
   */
  async generateDateRangeSummary(
    startDate: string,
    endDate: string,
    outputPath: string
  ): Promise<void> {
    const commits = await this.gitService.getCommits(1000);

    // Filter commits by date
    const filteredCommits = commits.filter(commit => {
      const commitDate = new Date(commit.date);
      return commitDate >= new Date(startDate) && commitDate <= new Date(endDate);
    });

    // Get unique tickets
    const ticketKeys = new Set<string>();
    for (const commit of filteredCommits) {
      if (commit.jiraTickets) {
        commit.jiraTickets.forEach(ticket => ticketKeys.add(ticket));
      }
    }

    // Generate documentation for each ticket
    const documentation: JiraTicketDocumentation[] = [];
    for (const ticketKey of ticketKeys) {
      const ticketCommits = filteredCommits.filter(commit =>
        commit.jiraTickets?.includes(ticketKey)
      );

      const doc = await this.generateTicketDocumentation(
        ticketKey,
        ticketCommits,
        {
          projectPath: '',
          outputPath,
          includeCodeDiff: false,
          includeHistory: true,
          generateSummary: true,
          dateRange: { start: startDate, end: endDate },
        }
      );

      if (doc) {
        documentation.push(doc);
      }
    }

    // Export documentation
    await this.exportAsMarkdown(documentation, outputPath);

    // Generate summary report
    const summaryMd = this.generateDateRangeSummaryMarkdown(
      documentation,
      startDate,
      endDate
    );
    await fs.promises.writeFile(
      path.join(outputPath, 'SUMMARY_REPORT.md'),
      summaryMd
    );
  }

  /**
   * Generate summary markdown for date range
   */
  private generateDateRangeSummaryMarkdown(
    documentation: JiraTicketDocumentation[],
    startDate: string,
    endDate: string
  ): string {
    let md = '# Summary Report\n\n';
    md += `**Period:** ${startDate} to ${endDate}\n\n`;

    md += '## Overview\n\n';
    md += `- **Total Tickets:** ${documentation.length}\n`;
    md += `- **Total Commits:** ${documentation.reduce(
      (sum, doc) => sum + doc.commits.length,
      0
    )}\n`;
    md += `- **Total Files:** ${documentation.reduce(
      (sum, doc) => sum + doc.filesAffected.length,
      0
    )}\n\n`;

    // Group by status
    const byStatus = new Map<string, number>();
    const byType = new Map<string, number>();

    for (const doc of documentation) {
      byStatus.set(doc.ticket.status, (byStatus.get(doc.ticket.status) || 0) + 1);
      byType.set(
        doc.ticket.issueType,
        (byType.get(doc.ticket.issueType) || 0) + 1
      );
    }

    md += '## By Status\n\n';
    for (const [status, count] of byStatus.entries()) {
      md += `- **${status}:** ${count}\n`;
    }
    md += '\n';

    md += '## By Type\n\n';
    for (const [type, count] of byType.entries()) {
      md += `- **${type}:** ${count}\n`;
    }
    md += '\n';

    md += '## Ticket Details\n\n';
    for (const doc of documentation) {
      md += `### ${doc.ticket.key}: ${doc.ticket.summary}\n\n`;
      md += `- **Status:** ${doc.ticket.status}\n`;
      md += `- **Type:** ${doc.ticket.issueType}\n`;
      md += `- **Commits:** ${doc.commits.length}\n`;
      md += `- **Files:** ${doc.filesAffected.length}\n\n`;
    }

    return md;
  }
}
