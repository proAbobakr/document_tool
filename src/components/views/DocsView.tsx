import React, { useState } from 'react';
import { useAppStore } from '../../store/app-store';
import { DocumentationGenerator } from '../../services/documentation/doc-generator';
import { AIManager } from '../../services/ai/ai-manager';
import { FileText, Download, RefreshCw } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export const DocsView: React.FC = () => {
  const { currentProject, aiConfig, documentation, setDocumentation, isGenerating, setIsGenerating } = useAppStore();
  const [selectedDoc, setSelectedDoc] = useState<number | null>(null);
  const [projectOverview, setProjectOverview] = useState('');

  const handleGenerateAll = async () => {
    if (!currentProject) return;

    try {
      setIsGenerating(true);
      const aiManager = new AIManager(aiConfig);
      const docGen = new DocumentationGenerator(aiManager, currentProject);

      const result = await docGen.generateProjectDocumentation(currentProject.path);
      setDocumentation(result.files);
      setProjectOverview(result.overview);
    } catch (error) {
      console.error('Error generating documentation:', error);
      alert('Failed to generate documentation: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExport = async () => {
    if (!currentProject) return;

    try {
      const aiManager = new AIManager(aiConfig);
      const docGen = new DocumentationGenerator(aiManager, currentProject);

      await docGen.exportDocumentation(
        {
          overview: projectOverview,
          files: documentation,
          architecture: '',
        },
        currentProject.path
      );

      alert('Documentation exported successfully!');
    } catch (error) {
      console.error('Error exporting documentation:', error);
      alert('Failed to export documentation');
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

  return (
    <div className="view-container">
      <div className="card">
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileText size={24} />
          Documentation
        </h1>

        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
          <button
            className="btn btn-primary"
            onClick={handleGenerateAll}
            disabled={isGenerating}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <RefreshCw size={18} />
            {isGenerating ? 'Generating...' : 'Generate All'}
          </button>

          {documentation.length > 0 && (
            <button
              className="btn btn-secondary"
              onClick={handleExport}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <Download size={18} />
              Export
            </button>
          )}
        </div>
      </div>

      {isGenerating && (
        <div className="card loading">
          <div className="spinner"></div>
          <p style={{ marginTop: '1rem' }}>Generating documentation...</p>
        </div>
      )}

      {projectOverview && (
        <div className="card">
          <h2>Project Overview</h2>
          <div style={{ marginTop: '1rem', lineHeight: '1.6' }}>
            <ReactMarkdown>{projectOverview}</ReactMarkdown>
          </div>
        </div>
      )}

      {documentation.length > 0 && (
        <div className="card">
          <h2>Files ({documentation.length})</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem', marginTop: '1rem' }}>
            <div style={{ borderRight: '1px solid #3c3c3c' }}>
              {documentation.map((doc, index) => (
                <div
                  key={index}
                  className="list-item"
                  onClick={() => setSelectedDoc(index)}
                  style={{
                    background: selectedDoc === index ? '#094771' : 'transparent',
                  }}
                >
                  <div style={{ fontWeight: 500 }}>{doc.fileName}</div>
                  <div style={{ fontSize: '12px', color: '#888', marginTop: '0.25rem' }}>
                    {doc.functions.length} functions, {doc.classes.length} classes
                  </div>
                </div>
              ))}
            </div>

            <div style={{ padding: '1rem', overflowY: 'auto', maxHeight: '600px' }}>
              {selectedDoc !== null && documentation[selectedDoc] && (
                <div>
                  <h3>{documentation[selectedDoc].fileName}</h3>
                  <p style={{ color: '#888', marginBottom: '1rem' }}>
                    {documentation[selectedDoc].summary}
                  </p>
                  <div style={{ lineHeight: '1.6' }}>
                    <ReactMarkdown>{documentation[selectedDoc].documentation}</ReactMarkdown>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
