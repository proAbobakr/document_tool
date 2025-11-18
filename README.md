# AI Documentation Generator

A powerful desktop application that automatically generates comprehensive documentation for your Android, iOS, and Spring Boot projects using AI models (local and online).

## Features

### 🚀 Multi-Platform Project Support
- **Android**: Gradle-based projects with Java/Kotlin
- **iOS**: Xcode projects with Swift/Objective-C
- **Spring Boot**: Maven/Gradle projects with Java
- **General**: Any codebase with JavaScript, TypeScript, Python, etc.

### 🔗 JIRA Integration
- Link commits to JIRA tickets automatically
- Fetch JIRA ticket history and details
- Generate documentation for specific JIRA tickets
- Track code changes by JIRA ticket
- Export JIRA-linked documentation as markdown

### ⏰ Scheduled Documentation with n8n
- Schedule automatic documentation generation
- n8n webhook integration for workflow automation
- Cron-based scheduling for periodic updates
- Timeline comparison for tracking project evolution
- Automated reports for date ranges

### 📈 Timeline & Change Tracking
- Create snapshots of project state over time
- Compare changes between time periods
- Track file modifications and author activity
- Generate timeline comparison reports
- Visual change history

### 🤖 Multiple AI Providers
- **Local AI**: Ollama integration for privacy-focused, offline documentation generation
- **Claude**: Anthropic's Claude API for high-quality documentation
- **ChatGPT**: OpenAI's GPT models for versatile documentation
- **Gemini**: Google's Gemini for fast documentation generation

### 📚 Documentation Features
- Automatic code analysis and documentation generation
- Function and class documentation with parameters and return types
- Project overview and architecture documentation
- Export documentation in Markdown format
- Batch documentation generation for entire projects

### 🔍 Advanced Search Engine
Search across your entire project:
- **File Search**: Find files by name
- **Content Search**: Search within file contents
- **Function Search**: Locate functions and methods
- **Commit Search**: Search through Git commit history

### 📊 Git Integration
- View commit history with detailed file changes
- Browse branches and tags
- Track file modifications over time
- Search through commit messages and diffs

### 🏷️ Release Management
- Create annotated Git tags for releases
- Track changes between releases
- View release history with commit details
- Automatic changelog generation

## Installation

### Prerequisites
- Node.js 18+ installed
- Git installed
- For local AI: [Ollama](https://ollama.ai/) installed and running

### Setup
```bash
# Install dependencies
npm install

# For development
npm start

# Build the application
npm run build

# Package for distribution
npm run package
```

## Usage

### 1. Configure AI Provider

On the home screen, select your preferred AI provider:

- **Local (Ollama)**: No API key required, runs locally
  - Default endpoint: `http://localhost:11434`
  - Model: `llama2` or any installed Ollama model

- **Claude**: Requires Anthropic API key
  - Recommended model: `claude-3-5-sonnet-20241022`

- **ChatGPT**: Requires OpenAI API key
  - Recommended model: `gpt-4-turbo-preview`

- **Gemini**: Requires Google API key
  - Recommended model: `gemini-pro`

### 2. Import Project

Click "Open Project" and select your project directory. The app will automatically detect:
- Project type (Android, iOS, Spring, or General)
- Programming languages used
- Build system
- Package/Bundle identifier

### 3. Generate Documentation

Navigate to the "Documentation" tab and click "Generate All" to:
- Analyze all source files
- Generate documentation for functions and classes
- Create project overview
- Generate architecture documentation

Export the documentation to your project directory as Markdown files.

### 4. Search Your Project

Use the Search feature to find:
- Files by name
- Functions and classes
- Content within files
- Git commits and changes

Enable/disable search categories as needed.

### 5. Explore Git History

View your Git repository:
- Recent commits with file changes
- Current branch and all branches
- Commit details and diffs

### 6. Manage Releases

Create releases (Git tags) for major changes:
- Tag versions (e.g., v1.0.0)
- Add release notes
- Track commits included in each release

## Project Structure

```
ai-doc-generator/
├── electron/              # Electron main and preload scripts
│   ├── main.ts           # Main Electron process
│   └── preload.ts        # Preload script for IPC
├── src/
│   ├── components/       # React components
│   │   ├── Sidebar.tsx   # Navigation sidebar
│   │   └── views/        # View components for each section
│   ├── services/         # Core services
│   │   ├── ai/           # AI integration (Local, Claude, GPT, Gemini)
│   │   ├── project/      # Project detection
│   │   ├── git/          # Git operations
│   │   ├── search/       # Search engine
│   │   └── documentation/# Documentation generator
│   ├── store/            # Zustand state management
│   ├── App.tsx           # Main App component
│   └── main.tsx          # React entry point
├── package.json          # Dependencies and scripts
├── tsconfig.json         # TypeScript configuration
└── vite.config.ts        # Vite build configuration
```

## Technologies Used

- **Electron**: Desktop application framework
- **React**: UI framework
- **TypeScript**: Type-safe development
- **Vite**: Fast build tool
- **Zustand**: State management
- **simple-git**: Git operations
- **acorn**: JavaScript/TypeScript parsing
- **AI SDKs**:
  - @anthropic-ai/sdk (Claude)
  - openai (ChatGPT)
  - axios (Gemini and Local AI)

## Configuration

### Local AI (Ollama)

Install Ollama and pull a model:
```bash
ollama pull llama2
# or
ollama pull codellama
```

Start Ollama server:
```bash
ollama serve
```

### API Keys

Store API keys securely in the application settings. They are not persisted to disk.

## Building for Production

### Windows
```bash
npm run package
```
Output: `release/AI Doc Generator Setup.exe`

### macOS
```bash
npm run package
```
Output: `release/AI Doc Generator.dmg`

### Linux
```bash
npm run package
```
Output: `release/AI Doc Generator.AppImage`

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT License - see LICENSE file for details

## Troubleshooting

### Ollama Connection Issues
- Ensure Ollama is running: `ollama serve`
- Check endpoint URL: default is `http://localhost:11434`
- Verify model is installed: `ollama list`

### Git Repository Not Detected
- Ensure the selected directory is a Git repository
- Check that `.git` directory exists
- Verify Git is installed: `git --version`

### Documentation Generation Fails
- Check AI provider API key is valid
- Verify network connection for online providers
- For local AI, ensure model is downloaded
- Check console for detailed error messages

## New Features

### JIRA Integration

Link your commits to JIRA tickets and generate comprehensive documentation:

```typescript
import { JiraService } from './src/services/jira/jira-service';
import { JiraDocumentationGenerator } from './src/services/documentation/jira-doc-generator';

// Initialize JIRA
const jiraService = new JiraService({
  host: 'your-company.atlassian.net',
  username: 'email@company.com',
  password: 'your-api-token',
});

// Generate documentation for JIRA tickets
const jiraDocGen = new JiraDocumentationGenerator(
  '/path/to/project',
  jiraService,
  aiManager
);

const docs = await jiraDocGen.generateAllTicketDocumentation({
  projectPath: '/path/to/project',
  outputPath: '/path/to/docs',
  includeCodeDiff: true,
  includeHistory: true,
  generateSummary: true,
});
```

### n8n Workflow Automation

See [N8N_SETUP.md](./N8N_SETUP.md) for detailed setup instructions.

Quick start:
1. Start the webhook service on port 3100
2. Configure n8n workflows to trigger documentation
3. Schedule periodic documentation generation
4. Integrate with JIRA webhooks for automatic updates

### Timeline Comparison

Track your project's evolution over time:

```typescript
import { TimelineService } from './src/services/timeline/timeline-service';

const timeline = new TimelineService('/path/to/project');

// Create snapshot
await timeline.createSnapshot();

// Compare with previous
const comparison = await timeline.compareWithPrevious();

// Export as markdown
const markdown = timeline.exportComparisonAsMarkdown(comparison);
```

### Scheduling

Schedule automatic documentation generation:

```typescript
import { SchedulerService } from './src/services/scheduler/scheduler-service';

const scheduler = new SchedulerService();

scheduler.createSchedule({
  name: 'Daily Docs',
  cronExpression: '0 2 * * *', // 2 AM daily
  enabled: true,
  projectPath: '/path/to/project',
  outputPath: '/path/to/docs',
  includeJira: true,
  compareTimeline: true,
});
```

## Support

For issues, questions, or feature requests, please open an issue on GitHub.

## Additional Documentation

- [N8N Setup Guide](./N8N_SETUP.md) - Complete guide for n8n integration and workflow automation
