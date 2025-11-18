import * as fs from 'fs';
import * as path from 'path';
import { GitService, GitCommit } from '../git/git-service';

export interface TimelineSnapshot {
  timestamp: string;
  commitHash: string;
  branch: string;
  totalCommits: number;
  totalFiles: number;
  fileChanges: FileChange[];
  commitsSince?: number;
  authors: string[];
  tags: string[];
}

export interface FileChange {
  path: string;
  type: 'added' | 'modified' | 'deleted';
  additions: number;
  deletions: number;
  lastModified: string;
  commits: number;
}

export interface TimelineComparison {
  period: {
    start: string;
    end: string;
  };
  previous: TimelineSnapshot;
  current: TimelineSnapshot;
  changes: {
    newCommits: number;
    newFiles: number;
    modifiedFiles: number;
    deletedFiles: number;
    totalAdditions: number;
    totalDeletions: number;
    activeAuthors: string[];
    newTags: string[];
  };
  highlights: string[];
  commitDetails: GitCommit[];
}

export class TimelineService {
  private gitService: GitService;
  private projectPath: string;
  private snapshotsPath: string;

  constructor(projectPath: string) {
    this.projectPath = projectPath;
    this.gitService = new GitService(projectPath);
    this.snapshotsPath = path.join(projectPath, '.doc-timeline');

    // Create snapshots directory if it doesn't exist
    if (!fs.existsSync(this.snapshotsPath)) {
      fs.mkdirSync(this.snapshotsPath, { recursive: true });
    }
  }

  /**
   * Create a timeline snapshot of the current project state
   */
  async createSnapshot(): Promise<TimelineSnapshot> {
    const commits = await this.gitService.getCommits(1000);
    const currentBranch = await this.gitService.getCurrentBranch();
    const tags = await this.gitService.getTags();

    // Get file changes
    const fileChanges = await this.analyzeFileChanges(commits);

    // Get unique authors
    const authors = Array.from(new Set(commits.map(c => c.author)));

    const snapshot: TimelineSnapshot = {
      timestamp: new Date().toISOString(),
      commitHash: commits[0]?.hash || '',
      branch: currentBranch,
      totalCommits: commits.length,
      totalFiles: fileChanges.length,
      fileChanges,
      authors,
      tags,
    };

    // Save snapshot to disk
    await this.saveSnapshot(snapshot);

    return snapshot;
  }

  /**
   * Analyze file changes from commits
   */
  private async analyzeFileChanges(commits: GitCommit[]): Promise<FileChange[]> {
    const fileMap = new Map<string, FileChange>();

    for (const commit of commits) {
      for (const file of commit.files) {
        if (!fileMap.has(file)) {
          fileMap.set(file, {
            path: file,
            type: 'modified',
            additions: 0,
            deletions: 0,
            lastModified: commit.date,
            commits: 1,
          });
        } else {
          const fileChange = fileMap.get(file)!;
          fileChange.commits++;
          // Update last modified if this commit is more recent
          if (new Date(commit.date) > new Date(fileChange.lastModified)) {
            fileChange.lastModified = commit.date;
          }
        }
      }
    }

    return Array.from(fileMap.values());
  }

  /**
   * Save snapshot to disk
   */
  private async saveSnapshot(snapshot: TimelineSnapshot): Promise<void> {
    const filename = `snapshot_${Date.now()}.json`;
    const filepath = path.join(this.snapshotsPath, filename);

    await fs.promises.writeFile(filepath, JSON.stringify(snapshot, null, 2));

    // Keep only last 30 snapshots
    await this.cleanOldSnapshots(30);
  }

  /**
   * Load the most recent snapshot
   */
  async getLatestSnapshot(): Promise<TimelineSnapshot | null> {
    const snapshots = await this.listSnapshots();
    if (snapshots.length === 0) return null;

    const latestFile = snapshots[snapshots.length - 1];
    const content = await fs.promises.readFile(latestFile, 'utf-8');
    return JSON.parse(content);
  }

  /**
   * Get snapshot by index (0 = latest)
   */
  async getSnapshot(index: number): Promise<TimelineSnapshot | null> {
    const snapshots = await this.listSnapshots();
    if (index >= snapshots.length) return null;

    const file = snapshots[snapshots.length - 1 - index];
    const content = await fs.promises.readFile(file, 'utf-8');
    return JSON.parse(content);
  }

  /**
   * List all snapshot files
   */
  private async listSnapshots(): Promise<string[]> {
    try {
      const files = await fs.promises.readdir(this.snapshotsPath);
      const snapshotFiles = files
        .filter(f => f.startsWith('snapshot_') && f.endsWith('.json'))
        .map(f => path.join(this.snapshotsPath, f))
        .sort();

      return snapshotFiles;
    } catch {
      return [];
    }
  }

  /**
   * Clean old snapshots, keeping only the specified number
   */
  private async cleanOldSnapshots(keep: number): Promise<void> {
    const snapshots = await this.listSnapshots();

    if (snapshots.length <= keep) return;

    const toDelete = snapshots.slice(0, snapshots.length - keep);

    for (const file of toDelete) {
      await fs.promises.unlink(file);
    }
  }

  /**
   * Compare current state with previous snapshot
   */
  async compareWithPrevious(): Promise<TimelineComparison | null> {
    const currentSnapshot = await this.createSnapshot();
    const previousSnapshot = await this.getSnapshot(1); // Get second-latest

    if (!previousSnapshot) {
      return null;
    }

    return this.compareSnapshots(previousSnapshot, currentSnapshot);
  }

  /**
   * Compare two snapshots
   */
  async compareSnapshots(
    previous: TimelineSnapshot,
    current: TimelineSnapshot
  ): Promise<TimelineComparison> {
    // Calculate changes
    const newCommits = current.totalCommits - previous.totalCommits;

    // Analyze file changes
    const previousFiles = new Set(previous.fileChanges.map(f => f.path));
    const currentFiles = new Set(current.fileChanges.map(f => f.path));

    const newFiles = Array.from(currentFiles).filter(f => !previousFiles.has(f));
    const deletedFiles = Array.from(previousFiles).filter(f => !currentFiles.has(f));
    const modifiedFiles = Array.from(currentFiles).filter(f => {
      if (!previousFiles.has(f)) return false;

      const prevFile = previous.fileChanges.find(fc => fc.path === f);
      const currFile = current.fileChanges.find(fc => fc.path === f);

      return (
        prevFile &&
        currFile &&
        new Date(currFile.lastModified) > new Date(prevFile.lastModified)
      );
    });

    // Calculate additions/deletions
    let totalAdditions = 0;
    let totalDeletions = 0;

    for (const file of current.fileChanges) {
      totalAdditions += file.additions;
      totalDeletions += file.deletions;
    }

    // Find new authors
    const activeAuthors = current.authors.filter(
      author => !previous.authors.includes(author)
    );

    // Find new tags
    const newTags = current.tags.filter(tag => !previous.tags.includes(tag));

    // Get recent commits
    const commits = await this.gitService.getCommits(newCommits > 0 ? newCommits : 10);

    // Generate highlights
    const highlights = this.generateHighlights({
      newCommits,
      newFiles: newFiles.length,
      modifiedFiles: modifiedFiles.length,
      deletedFiles: deletedFiles.length,
      activeAuthors,
      newTags,
    });

    return {
      period: {
        start: previous.timestamp,
        end: current.timestamp,
      },
      previous,
      current,
      changes: {
        newCommits,
        newFiles: newFiles.length,
        modifiedFiles: modifiedFiles.length,
        deletedFiles: deletedFiles.length,
        totalAdditions,
        totalDeletions,
        activeAuthors,
        newTags,
      },
      highlights,
      commitDetails: commits,
    };
  }

  /**
   * Generate highlights from changes
   */
  private generateHighlights(changes: any): string[] {
    const highlights: string[] = [];

    if (changes.newCommits > 0) {
      highlights.push(`${changes.newCommits} new commits added`);
    }

    if (changes.newFiles > 0) {
      highlights.push(`${changes.newFiles} new files created`);
    }

    if (changes.modifiedFiles > 0) {
      highlights.push(`${changes.modifiedFiles} files modified`);
    }

    if (changes.deletedFiles > 0) {
      highlights.push(`${changes.deletedFiles} files deleted`);
    }

    if (changes.newTags.length > 0) {
      highlights.push(`New releases: ${changes.newTags.join(', ')}`);
    }

    if (changes.activeAuthors.length > 0) {
      highlights.push(`New contributors: ${changes.activeAuthors.join(', ')}`);
    }

    return highlights;
  }

  /**
   * Get timeline history for a date range
   */
  async getTimelineHistory(startDate: Date, endDate: Date): Promise<TimelineSnapshot[]> {
    const snapshots = await this.listSnapshots();
    const history: TimelineSnapshot[] = [];

    for (const file of snapshots) {
      const content = await fs.promises.readFile(file, 'utf-8');
      const snapshot: TimelineSnapshot = JSON.parse(content);

      const snapshotDate = new Date(snapshot.timestamp);
      if (snapshotDate >= startDate && snapshotDate <= endDate) {
        history.push(snapshot);
      }
    }

    return history;
  }

  /**
   * Export timeline comparison as markdown
   */
  exportComparisonAsMarkdown(comparison: TimelineComparison): string {
    let md = '# Timeline Comparison\n\n';
    md += `**Period:** ${comparison.period.start} to ${comparison.period.end}\n\n`;

    md += '## Summary\n\n';
    for (const highlight of comparison.highlights) {
      md += `- ${highlight}\n`;
    }

    md += '\n## Changes\n\n';
    md += `- **New Commits:** ${comparison.changes.newCommits}\n`;
    md += `- **New Files:** ${comparison.changes.newFiles}\n`;
    md += `- **Modified Files:** ${comparison.changes.modifiedFiles}\n`;
    md += `- **Deleted Files:** ${comparison.changes.deletedFiles}\n`;
    md += `- **Total Additions:** ${comparison.changes.totalAdditions} lines\n`;
    md += `- **Total Deletions:** ${comparison.changes.totalDeletions} lines\n`;

    if (comparison.changes.activeAuthors.length > 0) {
      md += '\n## New Contributors\n\n';
      for (const author of comparison.changes.activeAuthors) {
        md += `- ${author}\n`;
      }
    }

    if (comparison.changes.newTags.length > 0) {
      md += '\n## New Releases\n\n';
      for (const tag of comparison.changes.newTags) {
        md += `- ${tag}\n`;
      }
    }

    md += '\n## Recent Commits\n\n';
    for (const commit of comparison.commitDetails.slice(0, 20)) {
      md += `### ${commit.hash.substring(0, 7)} - ${commit.message}\n\n`;
      md += `**Author:** ${commit.author}  \n`;
      md += `**Date:** ${commit.date}  \n`;
      md += `**Files:** ${commit.files.length}\n\n`;
    }

    return md;
  }
}
