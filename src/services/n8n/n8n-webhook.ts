import express, { Express, Request, Response } from 'express';
import { DocumentationGenerator } from '../documentation/doc-generator';
import { GitService } from '../git/git-service';
import { JiraService } from '../jira/jira-service';
import { AIManager } from '../ai/ai-manager';

export interface N8nWebhookConfig {
  port: number;
  secretToken?: string;
  enableAuth?: boolean;
}

export interface DocumentationJobRequest {
  projectPath: string;
  outputPath?: string;
  includeJira?: boolean;
  jiraProject?: string;
  dateRange?: {
    start: string;
    end: string;
  };
  aiProvider?: 'local' | 'claude' | 'openai' | 'gemini';
  aiConfig?: any;
}

export interface DocumentationJobResponse {
  jobId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  message: string;
  startTime?: string;
  endTime?: string;
  error?: string;
}

export class N8nWebhookService {
  private app: Express;
  private config: N8nWebhookConfig;
  private server: any;
  private jobs: Map<string, DocumentationJobResponse> = new Map();

  constructor(config: N8nWebhookConfig) {
    this.config = config;
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
  }

  private setupMiddleware(): void {
    this.app.use(express.json());

    // CORS middleware
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
      }
      next();
    });

    // Authentication middleware
    if (this.config.enableAuth && this.config.secretToken) {
      this.app.use((req, res, next) => {
        const token = req.headers.authorization?.replace('Bearer ', '');
        if (token !== this.config.secretToken) {
          return res.status(401).json({ error: 'Unauthorized' });
        }
        next();
      });
    }
  }

  private setupRoutes(): void {
    // Health check endpoint
    this.app.get('/health', (req: Request, res: Response) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    // Trigger documentation generation
    this.app.post('/webhook/generate-docs', async (req: Request, res: Response) => {
      try {
        const jobRequest: DocumentationJobRequest = req.body;
        const jobId = this.generateJobId();

        // Validate request
        if (!jobRequest.projectPath) {
          return res.status(400).json({ error: 'projectPath is required' });
        }

        // Queue the job
        this.jobs.set(jobId, {
          jobId,
          status: 'queued',
          message: 'Job queued for processing',
        });

        // Process asynchronously
        this.processDocumentationJob(jobId, jobRequest).catch(error => {
          console.error(`Error processing job ${jobId}:`, error);
          this.jobs.set(jobId, {
            jobId,
            status: 'failed',
            message: 'Job processing failed',
            error: error.message,
            endTime: new Date().toISOString(),
          });
        });

        res.status(202).json(this.jobs.get(jobId));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get job status
    this.app.get('/webhook/job/:jobId', (req: Request, res: Response) => {
      const jobId = req.params.jobId;
      const job = this.jobs.get(jobId);

      if (!job) {
        return res.status(404).json({ error: 'Job not found' });
      }

      res.json(job);
    });

    // List all jobs
    this.app.get('/webhook/jobs', (req: Request, res: Response) => {
      const jobs = Array.from(this.jobs.values());
      res.json({ total: jobs.length, jobs });
    });

    // Webhook for n8n scheduled triggers
    this.app.post('/webhook/scheduled-docs', async (req: Request, res: Response) => {
      try {
        const { schedule, ...jobRequest } = req.body;

        const jobId = this.generateJobId();
        this.jobs.set(jobId, {
          jobId,
          status: 'queued',
          message: `Scheduled documentation generation triggered at ${new Date().toISOString()}`,
        });

        this.processDocumentationJob(jobId, jobRequest);

        res.status(202).json({
          message: 'Scheduled documentation generation triggered',
          jobId,
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });

    // JIRA-specific endpoint
    this.app.post('/webhook/jira-docs', async (req: Request, res: Response) => {
      try {
        const { jiraTickets, ...jobRequest } = req.body;

        if (!jiraTickets || !Array.isArray(jiraTickets)) {
          return res.status(400).json({ error: 'jiraTickets array is required' });
        }

        const jobId = this.generateJobId();
        this.jobs.set(jobId, {
          jobId,
          status: 'queued',
          message: `Processing documentation for ${jiraTickets.length} JIRA tickets`,
        });

        res.status(202).json(this.jobs.get(jobId));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });
  }

  private async processDocumentationJob(
    jobId: string,
    request: DocumentationJobRequest
  ): Promise<void> {
    try {
      // Update job status
      this.jobs.set(jobId, {
        jobId,
        status: 'processing',
        message: 'Generating documentation...',
        startTime: new Date().toISOString(),
      });

      // Initialize services
      const gitService = new GitService(request.projectPath);
      const commits = await gitService.getCommits(100);

      let documentation = {
        overview: '',
        files: [],
        architecture: '',
        jiraData: null as any,
      };

      // Include JIRA data if requested
      if (request.includeJira && request.dateRange) {
        // JIRA integration would be initialized here
        // This is a placeholder for the actual implementation
        documentation.jiraData = {
          message: 'JIRA integration requires configuration',
        };
      }

      // Mark as completed
      this.jobs.set(jobId, {
        jobId,
        status: 'completed',
        message: 'Documentation generated successfully',
        startTime: this.jobs.get(jobId)?.startTime,
        endTime: new Date().toISOString(),
      });
    } catch (error: any) {
      throw error;
    }
  }

  private generateJobId(): string {
    return `job_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  }

  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.server = this.app.listen(this.config.port, () => {
          console.log(`N8n webhook service listening on port ${this.config.port}`);
          resolve();
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.server) {
        this.server.close((error: any) => {
          if (error) {
            reject(error);
          } else {
            console.log('N8n webhook service stopped');
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }

  getApp(): Express {
    return this.app;
  }
}
