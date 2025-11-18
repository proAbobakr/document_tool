import { create } from 'zustand';
import { AIConfig, AIProvider } from '../services/ai/types';
import { ProjectInfo } from '../services/project/project-detector';
import { GitCommit, GitRelease } from '../services/git/git-service';
import { SearchResult } from '../services/search/search-engine';
import { DocumentationResult } from '../services/documentation/doc-generator';

interface AppState {
  // Project
  currentProject: ProjectInfo | null;
  setCurrentProject: (project: ProjectInfo | null) => void;

  // AI Configuration
  aiConfig: AIConfig;
  setAIConfig: (config: AIConfig) => void;

  // Documentation
  documentation: DocumentationResult[];
  setDocumentation: (docs: DocumentationResult[]) => void;
  isGenerating: boolean;
  setIsGenerating: (isGenerating: boolean) => void;

  // Git
  commits: GitCommit[];
  setCommits: (commits: GitCommit[]) => void;
  releases: GitRelease[];
  setReleases: (releases: GitRelease[]) => void;
  currentBranch: string;
  setCurrentBranch: (branch: string) => void;

  // Search
  searchResults: SearchResult[];
  setSearchResults: (results: SearchResult[]) => void;

  // UI State
  currentView: 'home' | 'project' | 'docs' | 'git' | 'search' | 'releases';
  setCurrentView: (view: AppState['currentView']) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  // Project
  currentProject: null,
  setCurrentProject: (project) => set({ currentProject: project }),

  // AI Configuration
  aiConfig: {
    provider: 'local',
    localEndpoint: 'http://localhost:11434',
    model: 'llama2',
  },
  setAIConfig: (config) => set({ aiConfig: config }),

  // Documentation
  documentation: [],
  setDocumentation: (docs) => set({ documentation: docs }),
  isGenerating: false,
  setIsGenerating: (isGenerating) => set({ isGenerating }),

  // Git
  commits: [],
  setCommits: (commits) => set({ commits }),
  releases: [],
  setReleases: (releases) => set({ releases }),
  currentBranch: '',
  setCurrentBranch: (branch) => set({ currentBranch: branch }),

  // Search
  searchResults: [],
  setSearchResults: (results) => set({ searchResults: results }),

  // UI State
  currentView: 'home',
  setCurrentView: (view) => set({ currentView: view }),
  sidebarOpen: true,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
}));
