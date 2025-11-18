import simpleGit, { SimpleGit, LogResult, DiffResult, StatusResult } from 'simple-git';

export interface GitCommit {
  hash: string;
  date: string;
  message: string;
  author: string;
  files: string[];
}

export interface GitDiff {
  file: string;
  additions: number;
  deletions: number;
  changes: string;
}

export interface GitRelease {
  tag: string;
  date: string;
  message: string;
  commits: GitCommit[];
  totalChanges: {
    files: number;
    additions: number;
    deletions: number;
  };
}

export class GitService {
  private git: SimpleGit;
  private repoPath: string;

  constructor(repoPath: string) {
    this.repoPath = repoPath;
    this.git = simpleGit(repoPath);
  }

  async isGitRepository(): Promise<boolean> {
    try {
      await this.git.status();
      return true;
    } catch {
      return false;
    }
  }

  async getStatus(): Promise<StatusResult> {
    return await this.git.status();
  }

  async getCommits(limit: number = 50): Promise<GitCommit[]> {
    try {
      const log = await this.git.log({ maxCount: limit });
      const commits: GitCommit[] = [];

      for (const commit of log.all) {
        const files = await this.getCommitFiles(commit.hash);
        commits.push({
          hash: commit.hash,
          date: commit.date,
          message: commit.message,
          author: commit.author_name,
          files,
        });
      }

      return commits;
    } catch (error) {
      console.error('Error getting commits:', error);
      return [];
    }
  }

  async getCommitFiles(hash: string): Promise<string[]> {
    try {
      const result = await this.git.show([hash, '--name-only', '--format=']);
      return result.split('\n').filter(f => f.trim().length > 0);
    } catch {
      return [];
    }
  }

  async getDiff(file?: string): Promise<GitDiff[]> {
    try {
      const diff = file
        ? await this.git.diff([file])
        : await this.git.diff();

      const diffSummary = file
        ? await this.git.diffSummary([file])
        : await this.git.diffSummary();

      return diffSummary.files.map(f => ({
        file: f.file,
        additions: f.insertions,
        deletions: f.deletions,
        changes: diff,
      }));
    } catch (error) {
      console.error('Error getting diff:', error);
      return [];
    }
  }

  async getBranches(): Promise<string[]> {
    try {
      const branches = await this.git.branch();
      return branches.all;
    } catch {
      return [];
    }
  }

  async getCurrentBranch(): Promise<string> {
    try {
      const branch = await this.git.branch();
      return branch.current;
    } catch {
      return 'unknown';
    }
  }

  async getTags(): Promise<string[]> {
    try {
      const tags = await this.git.tags();
      return tags.all;
    } catch {
      return [];
    }
  }

  async createRelease(tag: string, message: string): Promise<void> {
    await this.git.addAnnotatedTag(tag, message);
  }

  async getReleases(): Promise<GitRelease[]> {
    try {
      const tags = await this.git.tags();
      const releases: GitRelease[] = [];

      for (const tag of tags.all) {
        try {
          const tagInfo = await this.git.show([tag]);
          const log = await this.git.log({ from: tag, to: 'HEAD' });

          const commits = await Promise.all(
            log.all.map(async commit => ({
              hash: commit.hash,
              date: commit.date,
              message: commit.message,
              author: commit.author_name,
              files: await this.getCommitFiles(commit.hash),
            }))
          );

          // Calculate total changes
          let totalFiles = new Set<string>();
          let totalAdditions = 0;
          let totalDeletions = 0;

          for (const commit of commits) {
            commit.files.forEach(f => totalFiles.add(f));
          }

          releases.push({
            tag,
            date: log.latest?.date || '',
            message: tagInfo.split('\n')[4] || '',
            commits,
            totalChanges: {
              files: totalFiles.size,
              additions: totalAdditions,
              deletions: totalDeletions,
            },
          });
        } catch (error) {
          console.error(`Error processing tag ${tag}:`, error);
        }
      }

      return releases;
    } catch (error) {
      console.error('Error getting releases:', error);
      return [];
    }
  }

  async searchInCommits(query: string): Promise<GitCommit[]> {
    try {
      const log = await this.git.log({
        '--grep': query,
        '--all': null,
      });

      return await Promise.all(
        log.all.map(async commit => ({
          hash: commit.hash,
          date: commit.date,
          message: commit.message,
          author: commit.author_name,
          files: await this.getCommitFiles(commit.hash),
        }))
      );
    } catch {
      return [];
    }
  }

  async getFileHistory(filePath: string, limit: number = 20): Promise<GitCommit[]> {
    try {
      const log = await this.git.log({ file: filePath, maxCount: limit });

      return await Promise.all(
        log.all.map(async commit => ({
          hash: commit.hash,
          date: commit.date,
          message: commit.message,
          author: commit.author_name,
          files: [filePath],
        }))
      );
    } catch {
      return [];
    }
  }
}
