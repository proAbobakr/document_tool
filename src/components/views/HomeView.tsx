import React, { useState } from 'react';
import { useAppStore } from '../../store/app-store';
import { ProjectDetector } from '../../services/project/project-detector';
import { AIProvider } from '../../services/ai/types';
import { FolderOpen, Settings } from 'lucide-react';

export const HomeView: React.FC = () => {
  const { setCurrentProject, setCurrentView, aiConfig, setAIConfig } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSelectProject = async () => {
    try {
      setError('');
      setLoading(true);

      const folderPath = await (window as any).electronAPI.selectFolder();
      if (!folderPath) {
        setLoading(false);
        return;
      }

      const projectInfo = await ProjectDetector.detectProject(folderPath);
      setCurrentProject(projectInfo);
      setCurrentView('project');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="view-container">
      <div className="card">
        <h1 style={{ fontSize: '2rem', marginBottom: '1rem' }}>
          AI Documentation Generator
        </h1>
        <p style={{ marginBottom: '2rem', color: '#888' }}>
          Generate comprehensive documentation for your Android, iOS, or Spring projects
          using AI models
        </p>

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
          <button
            className="btn btn-primary"
            onClick={handleSelectProject}
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <FolderOpen size={18} />
            {loading ? 'Loading...' : 'Open Project'}
          </button>
        </div>

        {error && <div className="error">{error}</div>}
      </div>

      <div className="card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Settings size={20} />
          AI Configuration
        </h2>

        <div className="form-group">
          <label>AI Provider</label>
          <select
            className="select"
            value={aiConfig.provider}
            onChange={(e) =>
              setAIConfig({ ...aiConfig, provider: e.target.value as AIProvider })
            }
          >
            <option value="local">Local (Ollama)</option>
            <option value="claude">Claude</option>
            <option value="gpt">ChatGPT</option>
            <option value="gemini">Gemini</option>
          </select>
        </div>

        {aiConfig.provider === 'local' && (
          <div className="form-group">
            <label>Local Endpoint</label>
            <input
              className="input"
              type="text"
              value={aiConfig.localEndpoint || 'http://localhost:11434'}
              onChange={(e) =>
                setAIConfig({ ...aiConfig, localEndpoint: e.target.value })
              }
              placeholder="http://localhost:11434"
            />
          </div>
        )}

        {aiConfig.provider !== 'local' && (
          <div className="form-group">
            <label>API Key</label>
            <input
              className="input"
              type="password"
              value={aiConfig.apiKey || ''}
              onChange={(e) => setAIConfig({ ...aiConfig, apiKey: e.target.value })}
              placeholder="Enter your API key"
            />
          </div>
        )}

        <div className="form-group">
          <label>Model</label>
          <input
            className="input"
            type="text"
            value={aiConfig.model || ''}
            onChange={(e) => setAIConfig({ ...aiConfig, model: e.target.value })}
            placeholder={
              aiConfig.provider === 'local'
                ? 'llama2'
                : aiConfig.provider === 'claude'
                ? 'claude-3-5-sonnet-20241022'
                : aiConfig.provider === 'gpt'
                ? 'gpt-4-turbo-preview'
                : 'gemini-pro'
            }
          />
        </div>
      </div>

      <div className="card">
        <h2>Features</h2>
        <ul style={{ marginLeft: '1.5rem', lineHeight: '2' }}>
          <li>📱 Support for Android, iOS, and Spring Boot projects</li>
          <li>🤖 Multiple AI providers (Local, Claude, GPT, Gemini)</li>
          <li>📚 Automatic documentation generation</li>
          <li>🔍 Advanced search (files, commits, functions)</li>
          <li>📊 Git integration and history tracking</li>
          <li>🏷️ Release management</li>
          <li>⚡ Fast and intuitive interface</li>
        </ul>
      </div>
    </div>
  );
};
