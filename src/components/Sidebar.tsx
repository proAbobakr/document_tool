import React from 'react';
import { useAppStore } from '../store/app-store';
import { Home, FolderOpen, FileText, GitBranch, Search, Tag } from 'lucide-react';
import './Sidebar.css';

export const Sidebar: React.FC = () => {
  const { currentView, setCurrentView, currentProject } = useAppStore();

  const menuItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'project', label: 'Project', icon: FolderOpen, disabled: !currentProject },
    { id: 'docs', label: 'Documentation', icon: FileText, disabled: !currentProject },
    { id: 'git', label: 'Git', icon: GitBranch, disabled: !currentProject },
    { id: 'search', label: 'Search', icon: Search, disabled: !currentProject },
    { id: 'releases', label: 'Releases', icon: Tag, disabled: !currentProject },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h1>AI Doc Gen</h1>
      </div>
      <nav className="sidebar-nav">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`nav-item ${currentView === item.id ? 'active' : ''} ${item.disabled ? 'disabled' : ''}`}
              onClick={() => !item.disabled && setCurrentView(item.id as any)}
              disabled={item.disabled}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      {currentProject && (
        <div className="sidebar-footer">
          <div className="project-info">
            <div className="project-name">{currentProject.name}</div>
            <div className="project-type">{currentProject.type}</div>
          </div>
        </div>
      )}
    </aside>
  );
};
