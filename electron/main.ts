import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Import services
let N8nWebhookService: any;
let SchedulerService: any;
let JiraService: any;
let TimelineService: any;

// Service instances
let webhookService: any = null;
let schedulerService: any = null;

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    title: 'AI Documentation Generator',
    backgroundColor: '#1e1e1e',
  });

  // Load the app
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  createWindow();

  // Initialize services
  try {
    // Dynamically import services (helps with ES modules)
    const n8nModule = await import('../src/services/n8n/n8n-webhook.js').catch(() => null);
    const schedulerModule = await import('../src/services/scheduler/scheduler-service.js').catch(() => null);
    const jiraModule = await import('../src/services/jira/jira-service.js').catch(() => null);
    const timelineModule = await import('../src/services/timeline/timeline-service.js').catch(() => null);

    if (n8nModule) {
      N8nWebhookService = n8nModule.N8nWebhookService;
    }
    if (schedulerModule) {
      SchedulerService = schedulerModule.SchedulerService;
      schedulerService = new SchedulerService();
    }
    if (jiraModule) {
      JiraService = jiraModule.JiraService;
    }
    if (timelineModule) {
      TimelineService = timelineModule.TimelineService;
    }

    console.log('Services initialized successfully');
  } catch (error) {
    console.error('Error initializing services:', error);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', async () => {
  // Stop services before quitting
  if (webhookService) {
    await webhookService.stop();
  }
  if (schedulerService) {
    schedulerService.stopAll();
  }

  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers
ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory'],
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle('select-file', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

// N8n Webhook Service Handlers
ipcMain.handle('n8n:start', async (_event, config) => {
  try {
    if (!N8nWebhookService) {
      throw new Error('N8n service not available');
    }

    if (webhookService) {
      await webhookService.stop();
    }

    webhookService = new N8nWebhookService(config);
    await webhookService.start();

    return { success: true, message: `Webhook service started on port ${config.port}` };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('n8n:stop', async () => {
  try {
    if (webhookService) {
      await webhookService.stop();
      webhookService = null;
      return { success: true, message: 'Webhook service stopped' };
    }
    return { success: false, error: 'Webhook service not running' };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('n8n:status', async () => {
  return {
    running: webhookService !== null,
  };
});

// Scheduler Service Handlers
ipcMain.handle('scheduler:create', async (_event, config) => {
  try {
    if (!schedulerService) {
      throw new Error('Scheduler service not available');
    }

    const taskId = schedulerService.createSchedule(config);
    return { success: true, taskId };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('scheduler:list', async () => {
  try {
    if (!schedulerService) {
      throw new Error('Scheduler service not available');
    }

    const schedules = schedulerService.getAllSchedules();
    return { success: true, schedules };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('scheduler:toggle', async (_event, taskId, enabled) => {
  try {
    if (!schedulerService) {
      throw new Error('Scheduler service not available');
    }

    schedulerService.toggleSchedule(taskId, enabled);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('scheduler:delete', async (_event, taskId) => {
  try {
    if (!schedulerService) {
      throw new Error('Scheduler service not available');
    }

    schedulerService.deleteSchedule(taskId);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('scheduler:execute', async (_event, taskId) => {
  try {
    if (!schedulerService) {
      throw new Error('Scheduler service not available');
    }

    const result = await schedulerService.executeScheduledTask(taskId);
    return { success: true, result };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('scheduler:stats', async () => {
  try {
    if (!schedulerService) {
      throw new Error('Scheduler service not available');
    }

    const stats = schedulerService.getStatistics();
    return { success: true, stats };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

// JIRA Service Handlers
ipcMain.handle('jira:initialize', async (_event, config) => {
  try {
    if (!JiraService) {
      throw new Error('JIRA service not available');
    }

    const jiraService = new JiraService(config);
    return { success: true, message: 'JIRA service initialized' };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('jira:get-ticket', async (_event, jiraConfig, ticketKey) => {
  try {
    if (!JiraService) {
      throw new Error('JIRA service not available');
    }

    const jiraService = new JiraService(jiraConfig);
    const ticket = await jiraService.getTicket(ticketKey);
    return { success: true, ticket };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('jira:search', async (_event, jiraConfig, jql, maxResults) => {
  try {
    if (!JiraService) {
      throw new Error('JIRA service not available');
    }

    const jiraService = new JiraService(jiraConfig);
    const tickets = await jiraService.searchTickets(jql, maxResults);
    return { success: true, tickets };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

// Timeline Service Handlers
ipcMain.handle('timeline:create-snapshot', async (_event, projectPath) => {
  try {
    if (!TimelineService) {
      throw new Error('Timeline service not available');
    }

    const timelineService = new TimelineService(projectPath);
    const snapshot = await timelineService.createSnapshot();
    return { success: true, snapshot };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('timeline:compare', async (_event, projectPath) => {
  try {
    if (!TimelineService) {
      throw new Error('Timeline service not available');
    }

    const timelineService = new TimelineService(projectPath);
    const comparison = await timelineService.compareWithPrevious();
    return { success: true, comparison };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('timeline:history', async (_event, projectPath, startDate, endDate) => {
  try {
    if (!TimelineService) {
      throw new Error('Timeline service not available');
    }

    const timelineService = new TimelineService(projectPath);
    const history = await timelineService.getTimelineHistory(
      new Date(startDate),
      new Date(endDate)
    );
    return { success: true, history };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});
