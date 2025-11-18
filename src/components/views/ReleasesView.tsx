import React, { useEffect, useState } from 'react';
import { useAppStore } from '../../store/app-store';
import { GitService } from '../../services/git/git-service';
import { Tag, Plus, Calendar, FileText } from 'lucide-react';

export const ReleasesView: React.FC = () => {
  const { currentProject, releases, setReleases } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [selectedRelease, setSelectedRelease] = useState<string | null>(null);

  useEffect(() => {
    if (currentProject) {
      loadReleases();
    }
  }, [currentProject]);

  const loadReleases = async () => {
    if (!currentProject) return;

    try {
      setLoading(true);
      const gitService = new GitService(currentProject.path);
      const gitReleases = await gitService.getReleases();
      setReleases(gitReleases);
    } catch (error) {
      console.error('Error loading releases:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRelease = async () => {
    if (!currentProject || !newTag.trim() || !newMessage.trim()) return;

    try {
      const gitService = new GitService(currentProject.path);
      await gitService.createRelease(newTag, newMessage);

      setNewTag('');
      setNewMessage('');
      setShowCreateDialog(false);

      await loadReleases();
      alert('Release created successfully!');
    } catch (error) {
      console.error('Error creating release:', error);
      alert('Failed to create release: ' + (error instanceof Error ? error.message : 'Unknown error'));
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
          <p style={{ marginTop: '1rem' }}>Loading releases...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="view-container">
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Tag size={24} />
            Releases
          </h1>
          <button
            className="btn btn-primary"
            onClick={() => setShowCreateDialog(!showCreateDialog)}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Plus size={18} />
            Create Release
          </button>
        </div>

        {showCreateDialog && (
          <div style={{ marginTop: '1.5rem', padding: '1.5rem', background: '#1e1e1e', borderRadius: '4px' }}>
            <h3 style={{ marginBottom: '1rem' }}>New Release</h3>
            <div className="form-group">
              <label>Tag Name</label>
              <input
                className="input"
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="v1.0.0"
              />
            </div>
            <div className="form-group">
              <label>Release Message</label>
              <textarea
                className="input"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Release notes..."
                rows={4}
                style={{ resize: 'vertical' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                className="btn btn-primary"
                onClick={handleCreateRelease}
                disabled={!newTag.trim() || !newMessage.trim()}
              >
                Create
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => setShowCreateDialog(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {releases.length > 0 ? (
        <div className="card">
          <h2>All Releases ({releases.length})</h2>

          <div style={{ marginTop: '1rem' }}>
            {releases.map((release) => (
              <div
                key={release.tag}
                className="list-item"
                onClick={() =>
                  setSelectedRelease(selectedRelease === release.tag ? null : release.tag)
                }
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <Tag size={18} />
                      <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>
                        {release.tag}
                      </span>
                    </div>
                    <div style={{ marginBottom: '0.5rem', color: '#d4d4d4' }}>
                      {release.message}
                    </div>
                    <div style={{ display: 'flex', gap: '1rem', fontSize: '12px', color: '#888' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Calendar size={14} />
                        {release.date ? new Date(release.date).toLocaleDateString() : 'N/A'}
                      </span>
                      <span>
                        {release.commits.length} commits
                      </span>
                      <span>
                        {release.totalChanges.files} files changed
                      </span>
                    </div>
                  </div>
                </div>

                {selectedRelease === release.tag && release.commits.length > 0 && (
                  <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #3c3c3c' }}>
                    <div style={{ fontWeight: 500, marginBottom: '0.5rem' }}>
                      Commits ({release.commits.length}):
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {release.commits.slice(0, 10).map((commit) => (
                        <div
                          key={commit.hash}
                          style={{
                            padding: '0.5rem',
                            background: '#1e1e1e',
                            borderRadius: '4px',
                          }}
                        >
                          <div style={{ fontSize: '13px', marginBottom: '0.25rem' }}>
                            {commit.message}
                          </div>
                          <div style={{ fontSize: '11px', color: '#888' }}>
                            {commit.author} • {new Date(commit.date).toLocaleDateString()}
                          </div>
                        </div>
                      ))}
                      {release.commits.length > 10 && (
                        <div style={{ fontSize: '12px', color: '#888', textAlign: 'center' }}>
                          ... and {release.commits.length - 10} more commits
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="card">
          <p style={{ textAlign: 'center', color: '#888' }}>
            No releases found. Create your first release!
          </p>
        </div>
      )}
    </div>
  );
};
