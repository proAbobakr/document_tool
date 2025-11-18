import React, { useEffect, useState } from 'react';
import { useAppStore } from '../../store/app-store';
import { GitService } from '../../services/git/git-service';
import { GitBranch, GitCommit as GitCommitIcon, Calendar, User } from 'lucide-react';

export const GitView: React.FC = () => {
  const { currentProject, commits, setCommits, currentBranch, setCurrentBranch } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [branches, setBranches] = useState<string[]>([]);
  const [selectedCommit, setSelectedCommit] = useState<string | null>(null);

  useEffect(() => {
    if (currentProject) {
      loadGitData();
    }
  }, [currentProject]);

  const loadGitData = async () => {
    if (!currentProject) return;

    try {
      setLoading(true);
      const gitService = new GitService(currentProject.path);

      const isRepo = await gitService.isGitRepository();
      if (!isRepo) {
        alert('This project is not a Git repository');
        return;
      }

      const [gitCommits, gitBranches, branch] = await Promise.all([
        gitService.getCommits(50),
        gitService.getBranches(),
        gitService.getCurrentBranch(),
      ]);

      setCommits(gitCommits);
      setBranches(gitBranches);
      setCurrentBranch(branch);
    } catch (error) {
      console.error('Error loading Git data:', error);
      alert('Failed to load Git data');
    } finally {
      setLoading(false);
    }
  };

  if (!currentProject) {
    return (
      <div className="view-container">
        <div className="card">
          <p>No project loaded</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="view-container">
        <div className="card loading">
          <div className="spinner"></div>
          <p style={{ marginTop: '1rem' }}>Loading Git data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="view-container">
      <div className="card">
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <GitBranch size={24} />
          Git Repository
        </h1>

        <div style={{ marginTop: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span style={{ color: '#888' }}>Current Branch:</span>
            <span className="badge badge-primary">{currentBranch}</span>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {branches.slice(0, 10).map((branch) => (
              <span key={branch} className="badge badge-secondary">
                {branch}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Recent Commits ({commits.length})</h2>

        <div style={{ marginTop: '1rem' }}>
          {commits.map((commit) => (
            <div
              key={commit.hash}
              className="list-item"
              onClick={() =>
                setSelectedCommit(selectedCommit === commit.hash ? null : commit.hash)
              }
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 500, marginBottom: '0.5rem' }}>
                    {commit.message}
                  </div>
                  <div style={{ display: 'flex', gap: '1rem', fontSize: '12px', color: '#888' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <User size={14} />
                      {commit.author}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Calendar size={14} />
                      {new Date(commit.date).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <code style={{ fontSize: '11px', padding: '0.25rem 0.5rem' }}>
                  {commit.hash.substring(0, 7)}
                </code>
              </div>

              {selectedCommit === commit.hash && (
                <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #3c3c3c' }}>
                  <div style={{ fontWeight: 500, marginBottom: '0.5rem' }}>
                    Modified Files ({commit.files.length}):
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    {commit.files.map((file, idx) => (
                      <code key={idx} style={{ fontSize: '12px', padding: '0.25rem' }}>
                        {file}
                      </code>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
