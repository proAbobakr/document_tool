import React from 'react';
import { useAppStore } from './store/app-store';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/views/HomeView';
import { ProjectView } from './components/views/ProjectView';
import { DocsView } from './components/views/DocsView';
import { GitView } from './components/views/GitView';
import { SearchView } from './components/views/SearchView';
import { ReleasesView } from './components/views/ReleasesView';
import './App.css';

function App() {
  const { currentView, sidebarOpen } = useAppStore();

  const renderView = () => {
    switch (currentView) {
      case 'home':
        return <HomeView />;
      case 'project':
        return <ProjectView />;
      case 'docs':
        return <DocsView />;
      case 'git':
        return <GitView />;
      case 'search':
        return <SearchView />;
      case 'releases':
        return <ReleasesView />;
      default:
        return <HomeView />;
    }
  };

  return (
    <div className="app">
      {sidebarOpen && <Sidebar />}
      <main className="main-content">
        {renderView()}
      </main>
    </div>
  );
}

export default App;
