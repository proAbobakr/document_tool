import React, { useState } from 'react';
import { useAppStore } from '../../store/app-store';
import { SearchEngine } from '../../services/search/search-engine';
import { Search, FileText, GitCommit, Code, File } from 'lucide-react';

export const SearchView: React.FC = () => {
  const { currentProject, searchResults, setSearchResults } = useAppStore();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchOptions, setSearchOptions] = useState({
    searchFiles: true,
    searchCommits: true,
    searchFunctions: true,
    searchContent: true,
  });

  const handleSearch = async () => {
    if (!currentProject || !query.trim()) return;

    try {
      setLoading(true);
      const searchEngine = new SearchEngine(currentProject.path);
      const results = await searchEngine.search(query, searchOptions);
      setSearchResults(results);
    } catch (error) {
      console.error('Error searching:', error);
      alert('Search failed: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'file':
        return <File size={16} />;
      case 'commit':
        return <GitCommit size={16} />;
      case 'function':
        return <Code size={16} />;
      case 'content':
        return <FileText size={16} />;
      default:
        return <Search size={16} />;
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
          <Search size={24} />
          Search
        </h1>

        <div style={{ marginTop: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              className="input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search in files, commits, functions..."
              style={{ flex: 1 }}
            />
            <button
              className="btn btn-primary"
              onClick={handleSearch}
              disabled={loading || !query.trim()}
            >
              {loading ? 'Searching...' : 'Search'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={searchOptions.searchFiles}
                onChange={(e) =>
                  setSearchOptions({ ...searchOptions, searchFiles: e.target.checked })
                }
              />
              <span>Files</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={searchOptions.searchCommits}
                onChange={(e) =>
                  setSearchOptions({ ...searchOptions, searchCommits: e.target.checked })
                }
              />
              <span>Commits</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={searchOptions.searchFunctions}
                onChange={(e) =>
                  setSearchOptions({ ...searchOptions, searchFunctions: e.target.checked })
                }
              />
              <span>Functions</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={searchOptions.searchContent}
                onChange={(e) =>
                  setSearchOptions({ ...searchOptions, searchContent: e.target.checked })
                }
              />
              <span>Content</span>
            </label>
          </div>
        </div>
      </div>

      {loading && (
        <div className="card loading">
          <div className="spinner"></div>
          <p style={{ marginTop: '1rem' }}>Searching...</p>
        </div>
      )}

      {searchResults.length > 0 && (
        <div className="card">
          <h2>Results ({searchResults.length})</h2>

          <div style={{ marginTop: '1rem' }}>
            {searchResults.map((result, index) => (
              <div key={index} className="list-item">
                <div style={{ display: 'flex', alignItems: 'start', gap: '0.75rem' }}>
                  <div style={{ marginTop: '0.25rem' }}>
                    {getIcon(result.type)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <span className="badge badge-secondary" style={{ fontSize: '11px' }}>
                        {result.type}
                      </span>
                      <code style={{ fontSize: '12px' }}>
                        {result.path.replace(currentProject.path, '')}
                        {result.line && `:${result.line}`}
                      </code>
                    </div>
                    <div style={{ marginBottom: '0.25rem' }}>
                      {result.content}
                    </div>
                    {result.context && (
                      <div style={{ fontSize: '12px', color: '#888' }}>
                        {result.context}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && searchResults.length === 0 && query && (
        <div className="card">
          <p style={{ textAlign: 'center', color: '#888' }}>
            No results found for "{query}"
          </p>
        </div>
      )}
    </div>
  );
};
