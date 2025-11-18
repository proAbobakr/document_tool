import * as cron from 'node-cron';
import { DocumentationGenerator } from '../documentation/doc-generator';
import { GitService } from '../git/git-service';
import { JiraService } from '../jira/jira-service';
import { TimelineService } from '../timeline/timeline-service';

export interface ScheduleConfig {
  name: string;
  cronExpression: string;
  enabled: boolean;
  projectPath: string;
  outputPath: string;
  includeJira: boolean;
  jiraProject?: string;
  compareTimeline: boolean;
  onComplete?: (result: ScheduleExecutionResult) => void;
  onError?: (error: Error) => void;
}

export interface ScheduleExecutionResult {
  scheduleName: string;
  executionTime: string;
  duration: number;
  success: boolean;
  filesGenerated: number;
  jiraTicketsProcessed?: number;
  timelineChanges?: any;
  error?: string;
}

export interface ScheduledTask {
  id: string;
  config: ScheduleConfig;
  task: cron.ScheduledTask;
  lastExecution?: ScheduleExecutionResult;
  nextExecution?: Date;
  executionHistory: ScheduleExecutionResult[];
}

export class SchedulerService {
  private tasks: Map<string, ScheduledTask> = new Map();
  private executionCount: number = 0;

  /**
   * Create a new scheduled task
   */
  createSchedule(config: ScheduleConfig): string {
    const id = this.generateTaskId(config.name);

    // Validate cron expression
    if (!cron.validate(config.cronExpression)) {
      throw new Error(`Invalid cron expression: ${config.cronExpression}`);
    }

    // Create the scheduled task
    const task = cron.schedule(
      config.cronExpression,
      async () => {
        if (config.enabled) {
          await this.executeScheduledTask(id);
        }
      },
      {
        scheduled: config.enabled,
      }
    );

    const scheduledTask: ScheduledTask = {
      id,
      config,
      task,
      executionHistory: [],
    };

    this.tasks.set(id, scheduledTask);

    console.log(`Scheduled task created: ${config.name} (${config.cronExpression})`);
    return id;
  }

  /**
   * Execute a scheduled task manually
   */
  async executeScheduledTask(taskId: string): Promise<ScheduleExecutionResult> {
    const scheduledTask = this.tasks.get(taskId);
    if (!scheduledTask) {
      throw new Error(`Task not found: ${taskId}`);
    }

    const startTime = Date.now();
    const executionTime = new Date().toISOString();

    try {
      console.log(`Executing scheduled task: ${scheduledTask.config.name}`);

      const result = await this.runDocumentationGeneration(scheduledTask.config);

      const duration = Date.now() - startTime;

      const executionResult: ScheduleExecutionResult = {
        scheduleName: scheduledTask.config.name,
        executionTime,
        duration,
        success: true,
        filesGenerated: result.filesGenerated,
        jiraTicketsProcessed: result.jiraTicketsProcessed,
        timelineChanges: result.timelineChanges,
      };

      // Update task history
      scheduledTask.lastExecution = executionResult;
      scheduledTask.executionHistory.push(executionResult);

      // Keep only last 50 executions
      if (scheduledTask.executionHistory.length > 50) {
        scheduledTask.executionHistory = scheduledTask.executionHistory.slice(-50);
      }

      // Call completion callback
      if (scheduledTask.config.onComplete) {
        scheduledTask.config.onComplete(executionResult);
      }

      console.log(`Task completed: ${scheduledTask.config.name} (${duration}ms)`);

      return executionResult;
    } catch (error: any) {
      const duration = Date.now() - startTime;

      const executionResult: ScheduleExecutionResult = {
        scheduleName: scheduledTask.config.name,
        executionTime,
        duration,
        success: false,
        filesGenerated: 0,
        error: error.message,
      };

      scheduledTask.lastExecution = executionResult;
      scheduledTask.executionHistory.push(executionResult);

      // Call error callback
      if (scheduledTask.config.onError) {
        scheduledTask.config.onError(error);
      }

      console.error(`Task failed: ${scheduledTask.config.name}`, error);

      return executionResult;
    }
  }

  /**
   * Run the actual documentation generation
   */
  private async runDocumentationGeneration(config: ScheduleConfig): Promise<{
    filesGenerated: number;
    jiraTicketsProcessed?: number;
    timelineChanges?: any;
  }> {
    const gitService = new GitService(config.projectPath);
    let filesGenerated = 0;
    let jiraTicketsProcessed = 0;
    let timelineChanges = null;

    // Get commits
    const commits = await gitService.getCommits(100);

    // Process JIRA integration if enabled
    if (config.includeJira) {
      const jiraService = new JiraService();
      // Note: JIRA service would need to be initialized with config
      // This is a placeholder for the actual implementation
      jiraTicketsProcessed = 0;
    }

    // Compare timeline if enabled
    if (config.compareTimeline) {
      const timelineService = new TimelineService(config.projectPath);
      timelineChanges = await timelineService.compareWithPrevious();
    }

    // Generate documentation
    // This would use the DocumentationGenerator
    // Placeholder for actual implementation
    filesGenerated = commits.length;

    return {
      filesGenerated,
      jiraTicketsProcessed: config.includeJira ? jiraTicketsProcessed : undefined,
      timelineChanges: config.compareTimeline ? timelineChanges : undefined,
    };
  }

  /**
   * Update an existing schedule
   */
  updateSchedule(taskId: string, updates: Partial<ScheduleConfig>): void {
    const scheduledTask = this.tasks.get(taskId);
    if (!scheduledTask) {
      throw new Error(`Task not found: ${taskId}`);
    }

    // Stop the current task
    scheduledTask.task.stop();

    // Update config
    scheduledTask.config = { ...scheduledTask.config, ...updates };

    // If cron expression changed, recreate the task
    if (updates.cronExpression && cron.validate(updates.cronExpression)) {
      scheduledTask.task = cron.schedule(
        updates.cronExpression,
        async () => {
          if (scheduledTask.config.enabled) {
            await this.executeScheduledTask(taskId);
          }
        },
        {
          scheduled: scheduledTask.config.enabled,
        }
      );
    } else if (scheduledTask.config.enabled) {
      // Restart with existing config
      scheduledTask.task.start();
    }

    console.log(`Schedule updated: ${scheduledTask.config.name}`);
  }

  /**
   * Enable or disable a schedule
   */
  toggleSchedule(taskId: string, enabled: boolean): void {
    const scheduledTask = this.tasks.get(taskId);
    if (!scheduledTask) {
      throw new Error(`Task not found: ${taskId}`);
    }

    scheduledTask.config.enabled = enabled;

    if (enabled) {
      scheduledTask.task.start();
      console.log(`Schedule enabled: ${scheduledTask.config.name}`);
    } else {
      scheduledTask.task.stop();
      console.log(`Schedule disabled: ${scheduledTask.config.name}`);
    }
  }

  /**
   * Delete a schedule
   */
  deleteSchedule(taskId: string): void {
    const scheduledTask = this.tasks.get(taskId);
    if (!scheduledTask) {
      throw new Error(`Task not found: ${taskId}`);
    }

    scheduledTask.task.stop();
    this.tasks.delete(taskId);

    console.log(`Schedule deleted: ${scheduledTask.config.name}`);
  }

  /**
   * Get all schedules
   */
  getAllSchedules(): ScheduledTask[] {
    return Array.from(this.tasks.values());
  }

  /**
   * Get a specific schedule
   */
  getSchedule(taskId: string): ScheduledTask | undefined {
    return this.tasks.get(taskId);
  }

  /**
   * Stop all schedules
   */
  stopAll(): void {
    for (const [taskId, scheduledTask] of this.tasks) {
      scheduledTask.task.stop();
    }
    console.log('All schedules stopped');
  }

  /**
   * Get execution statistics
   */
  getStatistics(): {
    totalTasks: number;
    activeTasks: number;
    totalExecutions: number;
    successfulExecutions: number;
    failedExecutions: number;
  } {
    let totalExecutions = 0;
    let successfulExecutions = 0;
    let failedExecutions = 0;
    let activeTasks = 0;

    for (const scheduledTask of this.tasks.values()) {
      if (scheduledTask.config.enabled) {
        activeTasks++;
      }

      for (const execution of scheduledTask.executionHistory) {
        totalExecutions++;
        if (execution.success) {
          successfulExecutions++;
        } else {
          failedExecutions++;
        }
      }
    }

    return {
      totalTasks: this.tasks.size,
      activeTasks,
      totalExecutions,
      successfulExecutions,
      failedExecutions,
    };
  }

  private generateTaskId(name: string): string {
    this.executionCount++;
    return `task_${name.replace(/\s+/g, '_').toLowerCase()}_${Date.now()}_${this.executionCount}`;
  }
}
