import JiraClient from 'jira-client';
import { GitCommit } from '../git/git-service';

export interface JiraConfig {
  host: string;
  username: string;
  password: string; // API token
  protocol?: 'https' | 'http';
  apiVersion?: string;
  strictSSL?: boolean;
}

export interface JiraTicket {
  key: string;
  summary: string;
  description: string;
  status: string;
  assignee: string;
  reporter: string;
  created: string;
  updated: string;
  issueType: string;
  priority: string;
  labels: string[];
  commits: GitCommit[];
}

export interface JiraCommitLink {
  ticketKey: string;
  commit: GitCommit;
  extractedFrom: 'message' | 'branch';
}

export interface JiraHistory {
  ticket: JiraTicket;
  changelog: JiraChangelogEntry[];
}

export interface JiraChangelogEntry {
  created: string;
  author: string;
  items: {
    field: string;
    from: string;
    to: string;
  }[];
}

export class JiraService {
  private jira: JiraClient | null = null;
  private config: JiraConfig | null = null;

  // Common JIRA ticket patterns: PROJ-123, ABC-456, etc.
  private readonly JIRA_TICKET_PATTERN = /\b([A-Z]{2,10}-\d+)\b/g;

  constructor(config?: JiraConfig) {
    if (config) {
      this.initialize(config);
    }
  }

  initialize(config: JiraConfig): void {
    this.config = config;
    this.jira = new JiraClient({
      protocol: config.protocol || 'https',
      host: config.host,
      username: config.username,
      password: config.password,
      apiVersion: config.apiVersion || '2',
      strictSSL: config.strictSSL !== false,
    });
  }

  isInitialized(): boolean {
    return this.jira !== null;
  }

  /**
   * Extract JIRA ticket IDs from commit message or branch name
   */
  extractTicketIds(text: string): string[] {
    const matches = text.match(this.JIRA_TICKET_PATTERN);
    return matches ? Array.from(new Set(matches)) : [];
  }

  /**
   * Link commits to JIRA tickets by extracting ticket IDs from commit messages
   */
  linkCommitsToTickets(commits: GitCommit[]): Map<string, GitCommit[]> {
    const ticketCommits = new Map<string, GitCommit[]>();

    for (const commit of commits) {
      const ticketIds = this.extractTicketIds(commit.message);

      for (const ticketId of ticketIds) {
        if (!ticketCommits.has(ticketId)) {
          ticketCommits.set(ticketId, []);
        }
        ticketCommits.get(ticketId)!.push(commit);
      }
    }

    return ticketCommits;
  }

  /**
   * Fetch JIRA ticket details
   */
  async getTicket(ticketKey: string): Promise<JiraTicket | null> {
    if (!this.jira) {
      throw new Error('JIRA client not initialized');
    }

    try {
      const issue = await this.jira.findIssue(ticketKey);

      return {
        key: issue.key,
        summary: issue.fields.summary,
        description: issue.fields.description || '',
        status: issue.fields.status.name,
        assignee: issue.fields.assignee?.displayName || 'Unassigned',
        reporter: issue.fields.reporter?.displayName || 'Unknown',
        created: issue.fields.created,
        updated: issue.fields.updated,
        issueType: issue.fields.issuetype.name,
        priority: issue.fields.priority?.name || 'None',
        labels: issue.fields.labels || [],
        commits: [],
      };
    } catch (error) {
      console.error(`Error fetching JIRA ticket ${ticketKey}:`, error);
      return null;
    }
  }

  /**
   * Fetch JIRA ticket history/changelog
   */
  async getTicketHistory(ticketKey: string): Promise<JiraHistory | null> {
    if (!this.jira) {
      throw new Error('JIRA client not initialized');
    }

    try {
      const issue = await this.jira.findIssue(ticketKey, 'changelog');
      const ticket = await this.getTicket(ticketKey);

      if (!ticket) return null;

      const changelog: JiraChangelogEntry[] = issue.changelog.histories.map((history: any) => ({
        created: history.created,
        author: history.author.displayName,
        items: history.items.map((item: any) => ({
          field: item.field,
          from: item.fromString || '',
          to: item.toString || '',
        })),
      }));

      return {
        ticket,
        changelog,
      };
    } catch (error) {
      console.error(`Error fetching JIRA history for ${ticketKey}:`, error);
      return null;
    }
  }

  /**
   * Search JIRA tickets by JQL query
   */
  async searchTickets(jql: string, maxResults: number = 50): Promise<JiraTicket[]> {
    if (!this.jira) {
      throw new Error('JIRA client not initialized');
    }

    try {
      const searchResults = await this.jira.searchJira(jql, {
        maxResults,
        fields: [
          'summary',
          'description',
          'status',
          'assignee',
          'reporter',
          'created',
          'updated',
          'issuetype',
          'priority',
          'labels',
        ],
      });

      return searchResults.issues.map((issue: any) => ({
        key: issue.key,
        summary: issue.fields.summary,
        description: issue.fields.description || '',
        status: issue.fields.status.name,
        assignee: issue.fields.assignee?.displayName || 'Unassigned',
        reporter: issue.fields.reporter?.displayName || 'Unknown',
        created: issue.fields.created,
        updated: issue.fields.updated,
        issueType: issue.fields.issuetype.name,
        priority: issue.fields.priority?.name || 'None',
        labels: issue.fields.labels || [],
        commits: [],
      }));
    } catch (error) {
      console.error('Error searching JIRA tickets:', error);
      return [];
    }
  }

  /**
   * Get tickets updated within a date range
   */
  async getTicketsUpdatedInRange(
    startDate: string,
    endDate: string,
    project?: string
  ): Promise<JiraTicket[]> {
    const projectFilter = project ? `AND project = ${project}` : '';
    const jql = `updated >= "${startDate}" AND updated <= "${endDate}" ${projectFilter} ORDER BY updated DESC`;
    return this.searchTickets(jql, 100);
  }

  /**
   * Enrich commits with JIRA ticket information
   */
  async enrichCommitsWithJiraData(commits: GitCommit[]): Promise<JiraCommitLink[]> {
    const links: JiraCommitLink[] = [];
    const ticketCommitsMap = this.linkCommitsToTickets(commits);

    for (const [ticketKey, ticketCommits] of ticketCommitsMap.entries()) {
      for (const commit of ticketCommits) {
        links.push({
          ticketKey,
          commit,
          extractedFrom: 'message',
        });
      }
    }

    return links;
  }

  /**
   * Get complete ticket information with linked commits
   */
  async getTicketWithCommits(
    ticketKey: string,
    commits: GitCommit[]
  ): Promise<JiraTicket | null> {
    const ticket = await this.getTicket(ticketKey);
    if (!ticket) return null;

    const relatedCommits = commits.filter(commit =>
      this.extractTicketIds(commit.message).includes(ticketKey)
    );

    ticket.commits = relatedCommits;
    return ticket;
  }

  /**
   * Generate a summary of JIRA activity for a time period
   */
  async getActivitySummary(
    startDate: string,
    endDate: string,
    project?: string
  ): Promise<{
    totalTickets: number;
    byStatus: Map<string, number>;
    byType: Map<string, number>;
    byAssignee: Map<string, number>;
    tickets: JiraTicket[];
  }> {
    const tickets = await this.getTicketsUpdatedInRange(startDate, endDate, project);

    const byStatus = new Map<string, number>();
    const byType = new Map<string, number>();
    const byAssignee = new Map<string, number>();

    for (const ticket of tickets) {
      byStatus.set(ticket.status, (byStatus.get(ticket.status) || 0) + 1);
      byType.set(ticket.issueType, (byType.get(ticket.issueType) || 0) + 1);
      byAssignee.set(ticket.assignee, (byAssignee.get(ticket.assignee) || 0) + 1);
    }

    return {
      totalTickets: tickets.length,
      byStatus,
      byType,
      byAssignee,
      tickets,
    };
  }
}
