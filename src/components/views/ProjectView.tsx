import React from 'react';
import { useAppStore } from '../../store/app-store';
import { FolderOpen, Code, Package, GitBranch } from 'lucide-react';

export const ProjectView: React.FC = () => {
  const { currentProject } = useAppStore();

  if (!currentProject) {
    return (
      <div className="view-container">
        <div className="card">
          <p>No project loaded</p>
        </div>
      </div>
    );
  }

  return (
    <div className="view-container">
      <div className="card">
        <h1>{currentProject.name}</h1>
        <p style={{ color: '#888', marginBottom: '2rem' }}>{currentProject.path}</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <div className="badge badge-primary" style={{ padding: '1rem', textAlign: 'center' }}>
            <div style={{ fontSize: '12px', opacity: 0.8 }}>Type</div>
            <div style={{ fontSize: '18px', fontWeight: 'bold', marginTop: '0.5rem' }}>
              {currentProject.type}
            </div>
          </div>

          {currentProject.framework && (
            <div className="badge badge-secondary" style={{ padding: '1rem', textAlign: 'center' }}>
              <div style={{ fontSize: '12px', opacity: 0.8 }}>Framework</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', marginTop: '0.5rem' }}>
                {currentProject.framework}
              </div>
            </div>
          )}

          {currentProject.buildSystem && (
            <div className="badge badge-secondary" style={{ padding: '1rem', textAlign: 'center' }}>
              <div style={{ fontSize: '12px', opacity: 0.8 }}>Build System</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', marginTop: '0.5rem' }}>
                {currentProject.buildSystem}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Code size={20} />
          Languages
        </h2>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {currentProject.language.map((lang) => (
            <span key={lang} className="badge badge-secondary">
              {lang}
            </span>
          ))}
        </div>
      </div>

      {currentProject.packageName && (
        <div className="card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Package size={20} />
            Package
          </h2>
          <code style={{ display: 'block', padding: '0.75rem' }}>
            {currentProject.packageName}
          </code>
        </div>
      )}

      <div className="card">
        <h2>Quick Actions</h2>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '1rem' }}>
          <button className="btn btn-primary">Generate Documentation</button>
          <button className="btn btn-secondary">View Git History</button>
          <button className="btn btn-secondary">Search Project</button>
          <button className="btn btn-secondary">Create Release</button>
        </div>
      </div>
    </div>
  );
};
