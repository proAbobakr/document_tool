# n8n Integration Setup Guide

This guide explains how to set up n8n workflows to schedule automatic documentation generation with JIRA integration.

## Prerequisites

1. **n8n installed and running**
   - Install n8n: `npm install n8n -g`
   - Start n8n: `n8n start`
   - Access at: http://localhost:5678

2. **AI Doc Generator running**
   - The app must be running with webhook service enabled
   - Default webhook port: 3100

3. **JIRA Access** (optional)
   - JIRA instance URL
   - API token or credentials
   - Project key

## Webhook Endpoints

The AI Doc Generator exposes the following webhook endpoints:

### Health Check
- **URL:** `http://localhost:3100/health`
- **Method:** GET
- **Response:** `{"status": "ok", "timestamp": "..."}`

### Generate Documentation
- **URL:** `http://localhost:3100/webhook/generate-docs`
- **Method:** POST
- **Body:**
  ```json
  {
    "projectPath": "/path/to/project",
    "outputPath": "/path/to/output",
    "includeJira": true,
    "jiraProject": "PROJ",
    "dateRange": {
      "start": "2024-01-01",
      "end": "2024-12-31"
    },
    "aiProvider": "claude",
    "aiConfig": {
      "apiKey": "your-api-key",
      "model": "claude-3-5-sonnet-20241022"
    }
  }
  ```
- **Response:** Job status with jobId

### Scheduled Documentation (n8n specific)
- **URL:** `http://localhost:3100/webhook/scheduled-docs`
- **Method:** POST
- **Body:** Same as generate-docs
- **Response:** Job confirmation

### JIRA-specific Documentation
- **URL:** `http://localhost:3100/webhook/jira-docs`
- **Method:** POST
- **Body:**
  ```json
  {
    "projectPath": "/path/to/project",
    "jiraTickets": ["PROJ-123", "PROJ-456"],
    "outputPath": "/path/to/output"
  }
  ```

### Job Status
- **URL:** `http://localhost:3100/webhook/job/:jobId`
- **Method:** GET
- **Response:** Job status and details

## n8n Workflow Examples

### 1. Daily Documentation Generation

```json
{
  "name": "Daily Documentation Generation",
  "nodes": [
    {
      "name": "Schedule",
      "type": "n8n-nodes-base.cron",
      "position": [250, 300],
      "parameters": {
        "triggerTimes": {
          "item": [
            {
              "mode": "everyDay",
              "hour": 2,
              "minute": 0
            }
          ]
        }
      }
    },
    {
      "name": "Generate Docs",
      "type": "n8n-nodes-base.httpRequest",
      "position": [450, 300],
      "parameters": {
        "method": "POST",
        "url": "http://localhost:3100/webhook/scheduled-docs",
        "jsonParameters": true,
        "options": {},
        "bodyParametersJson": "{\n  \"projectPath\": \"/home/user/my-project\",\n  \"outputPath\": \"/home/user/my-project/docs\",\n  \"includeJira\": true,\n  \"jiraProject\": \"PROJ\"\n}"
      }
    },
    {
      "name": "Send Notification",
      "type": "n8n-nodes-base.slack",
      "position": [650, 300],
      "parameters": {
        "channel": "#documentation",
        "text": "Documentation generated successfully!"
      }
    }
  ],
  "connections": {
    "Schedule": {
      "main": [[{"node": "Generate Docs"}]]
    },
    "Generate Docs": {
      "main": [[{"node": "Send Notification"}]]
    }
  }
}
```

### 2. JIRA-Triggered Documentation

This workflow generates documentation when a JIRA ticket is updated:

```json
{
  "name": "JIRA-Triggered Documentation",
  "nodes": [
    {
      "name": "JIRA Webhook",
      "type": "n8n-nodes-base.jiraTrigger",
      "position": [250, 300],
      "parameters": {
        "events": ["jira:issue_updated"],
        "additionalFields": {}
      }
    },
    {
      "name": "Extract Ticket Info",
      "type": "n8n-nodes-base.function",
      "position": [450, 300],
      "parameters": {
        "functionCode": "const issue = items[0].json;\nreturn [{\n  json: {\n    ticketKey: issue.issue.key,\n    projectPath: '/home/user/my-project',\n    outputPath: '/home/user/my-project/docs/jira'\n  }\n}];"
      }
    },
    {
      "name": "Generate JIRA Docs",
      "type": "n8n-nodes-base.httpRequest",
      "position": [650, 300],
      "parameters": {
        "method": "POST",
        "url": "http://localhost:3100/webhook/jira-docs",
        "jsonParameters": true,
        "bodyParametersJson": "={\n  \"projectPath\": \"{{$json.projectPath}}\",\n  \"jiraTickets\": [\"{{$json.ticketKey}}\"],\n  \"outputPath\": \"{{$json.outputPath}}\"\n}"
      }
    }
  ],
  "connections": {
    "JIRA Webhook": {
      "main": [[{"node": "Extract Ticket Info"}]]
    },
    "Extract Ticket Info": {
      "main": [[{"node": "Generate JIRA Docs"}]]
    }
  }
}
```

### 3. Weekly Timeline Comparison

```json
{
  "name": "Weekly Timeline Comparison",
  "nodes": [
    {
      "name": "Weekly Schedule",
      "type": "n8n-nodes-base.cron",
      "position": [250, 300],
      "parameters": {
        "triggerTimes": {
          "item": [
            {
              "mode": "everyWeek",
              "weekday": 1,
              "hour": 9,
              "minute": 0
            }
          ]
        }
      }
    },
    {
      "name": "Calculate Date Range",
      "type": "n8n-nodes-base.function",
      "position": [450, 300],
      "parameters": {
        "functionCode": "const now = new Date();\nconst lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);\nreturn [{\n  json: {\n    start: lastWeek.toISOString().split('T')[0],\n    end: now.toISOString().split('T')[0]\n  }\n}];"
      }
    },
    {
      "name": "Generate Docs with Timeline",
      "type": "n8n-nodes-base.httpRequest",
      "position": [650, 300],
      "parameters": {
        "method": "POST",
        "url": "http://localhost:3100/webhook/generate-docs",
        "jsonParameters": true,
        "bodyParametersJson": "={\n  \"projectPath\": \"/home/user/my-project\",\n  \"outputPath\": \"/home/user/my-project/docs/weekly\",\n  \"includeJira\": true,\n  \"dateRange\": {\n    \"start\": \"{{$json.start}}\",\n    \"end\": \"{{$json.end}}\"\n  }\n}"
      }
    }
  ],
  "connections": {
    "Weekly Schedule": {
      "main": [[{"node": "Calculate Date Range"}]]
    },
    "Calculate Date Range": {
      "main": [[{"node": "Generate Docs with Timeline"}]]
    }
  }
}
```

### 4. Git Push Triggered Documentation

Generate documentation when code is pushed to main branch:

```json
{
  "name": "Git Push Documentation",
  "nodes": [
    {
      "name": "Git Webhook",
      "type": "n8n-nodes-base.webhook",
      "position": [250, 300],
      "parameters": {
        "path": "git-push",
        "responseMode": "responseNode",
        "options": {}
      }
    },
    {
      "name": "Filter Main Branch",
      "type": "n8n-nodes-base.if",
      "position": [450, 300],
      "parameters": {
        "conditions": {
          "string": [
            {
              "value1": "={{$json.ref}}",
              "value2": "refs/heads/main"
            }
          ]
        }
      }
    },
    {
      "name": "Generate Docs",
      "type": "n8n-nodes-base.httpRequest",
      "position": [650, 250],
      "parameters": {
        "method": "POST",
        "url": "http://localhost:3100/webhook/generate-docs",
        "jsonParameters": true,
        "bodyParametersJson": "{\n  \"projectPath\": \"/home/user/my-project\",\n  \"outputPath\": \"/home/user/my-project/docs\",\n  \"includeJira\": true\n}"
      }
    },
    {
      "name": "Respond",
      "type": "n8n-nodes-base.respondToWebhook",
      "position": [850, 250],
      "parameters": {
        "respondWith": "json",
        "responseBody": "={\"status\": \"Documentation generation triggered\"}"
      }
    }
  ],
  "connections": {
    "Git Webhook": {
      "main": [[{"node": "Filter Main Branch"}]]
    },
    "Filter Main Branch": {
      "main": [[{"node": "Generate Docs"}]]
    },
    "Generate Docs": {
      "main": [[{"node": "Respond"}]]
    }
  }
}
```

## Configuration

### Enable Webhook Service in Electron App

Add to your electron main process configuration:

```typescript
import { N8nWebhookService } from './services/n8n/n8n-webhook';

const webhookService = new N8nWebhookService({
  port: 3100,
  secretToken: 'your-secret-token', // Optional
  enableAuth: false, // Set to true for authentication
});

await webhookService.start();
```

### JIRA Configuration

Configure JIRA credentials in your application:

```typescript
import { JiraService } from './services/jira/jira-service';

const jiraService = new JiraService({
  host: 'your-company.atlassian.net',
  username: 'your-email@company.com',
  password: 'your-api-token',
  protocol: 'https',
  apiVersion: '2',
  strictSSL: true,
});
```

## Cron Schedule Examples

Common cron expressions for scheduling:

- **Daily at 2 AM:** `0 2 * * *`
- **Every Monday at 9 AM:** `0 9 * * 1`
- **Every 6 hours:** `0 */6 * * *`
- **First day of month:** `0 0 1 * *`
- **Every weekday at noon:** `0 12 * * 1-5`

## Using the Scheduler Service Directly

You can also use the built-in scheduler service without n8n:

```typescript
import { SchedulerService } from './services/scheduler/scheduler-service';

const scheduler = new SchedulerService();

const taskId = scheduler.createSchedule({
  name: 'Daily Documentation',
  cronExpression: '0 2 * * *', // 2 AM daily
  enabled: true,
  projectPath: '/path/to/project',
  outputPath: '/path/to/output',
  includeJira: true,
  jiraProject: 'PROJ',
  compareTimeline: true,
  onComplete: (result) => {
    console.log('Documentation generated:', result);
  },
  onError: (error) => {
    console.error('Error:', error);
  },
});
```

## Timeline Comparison

The timeline service automatically tracks changes over time:

```typescript
import { TimelineService } from './services/timeline/timeline-service';

const timeline = new TimelineService('/path/to/project');

// Create a snapshot
await timeline.createSnapshot();

// Compare with previous
const comparison = await timeline.compareWithPrevious();

if (comparison) {
  console.log('Changes:', comparison.changes);
  console.log('Highlights:', comparison.highlights);

  // Export as markdown
  const markdown = timeline.exportComparisonAsMarkdown(comparison);
}
```

## Troubleshooting

### Webhook Service Not Starting

- Check if port 3100 is available
- Verify no firewall blocking the port
- Check console for error messages

### JIRA Connection Issues

- Verify JIRA credentials are correct
- Check if API token has necessary permissions
- Ensure JIRA host URL is correct (without https://)

### Documentation Generation Fails

- Verify project path exists and is a git repository
- Check if AI provider API keys are configured
- Ensure output path is writable

## Security Considerations

1. **Use Authentication:** Enable webhook authentication for production
2. **Secret Tokens:** Use strong secret tokens
3. **JIRA Credentials:** Store JIRA credentials securely
4. **API Keys:** Never commit API keys to version control
5. **Network:** Run webhook service on localhost or behind firewall

## Best Practices

1. **Scheduling:**
   - Run documentation generation during off-peak hours
   - Avoid overlapping schedules
   - Monitor execution times

2. **Storage:**
   - Archive old documentation
   - Use timeline snapshots to track changes
   - Keep last 30 snapshots by default

3. **JIRA Integration:**
   - Use specific JQL queries to filter tickets
   - Limit date ranges for better performance
   - Cache JIRA data when possible

4. **Monitoring:**
   - Set up notifications for failures
   - Track execution statistics
   - Review logs regularly

## Support

For issues or questions:
- Check logs in the application console
- Review n8n workflow execution logs
- Verify all services are running properly
