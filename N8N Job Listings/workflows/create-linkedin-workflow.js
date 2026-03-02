/**
 * Create LinkedIn Job Scraper Workflow in n8n
 */

require('dotenv').config();
const { N8nAPI } = require('../src/lib/n8n-api');

async function createLinkedInWorkflow() {
  console.log('🏗️ Creating LinkedIn Job Scraper workflow...');
  
  const n8n = new N8nAPI();
  
  try {
    // Connect to n8n
    await n8n.connect();
    
    // Define the workflow structure
    const linkedinWorkflow = {
      name: 'LinkedIn Job Scraper',
      active: true,
      nodes: [
        // Schedule Trigger - Every 6 hours
        {
          parameters: {
            interval: {
              mode: 'everyInterval',
              interval: {
                amount: 6,
                unit: 'hours'
              }
            }
          },
          id: 'schedule',
          name: 'Every 6 Hours',
          type: 'n8n-nodes-base.scheduleTrigger',
          typeVersion: 1,
          position: [ 240, 300 ]
        },
        
        // LinkedIn API Call
        {
          parameters: {
            url: 'https://api.linkedin.com/v2/jobs',
            sendHeaders: true,
            headerParameters: {
              parameters: [
                {
                  name: 'Authorization',
                  value: 'Bearer {{ $env.LINKEDIN_ACCESS_TOKEN }}'
                }
              ]
            },
            sendQuery: true,
            queryParameters: {
              parameters: [
                {
                  name: 'keywords',
                  value: 'Technical Solutions Engineer,Data Analyst,Platform Support'
                },
                {
                  name: 'location',
                  value: 'India,Ireland'
                },
                {
                  name: 'experienceLevel',
                  value: 'Entry,Associate'
                },
                {
                  name: 'count',
                  value: 50
                }
              ]
            },
            options: {
              response: {
                response: {
                  response: {
                    responseFormat: 'default',
                    responseBody: 'binary'
                  },
                  httpCode: '20X'
                },
              }
            }
          },
          id: 'linkedin-api',
          name: 'LinkedIn API',
          type: 'n8n-nodes-base.httpRequest',
          typeVersion: 4,
          position: [ 460, 300 ]
        },
        
        // Job Processing - JavaScript Code
        {
          parameters: {
            jsCode: [
              {
                line: "// Process LinkedIn API response and extract job data",
                "lineNum": 1
              },
              {
                line: "const response = $input.all()[0];",
                "lineNum": 2
              },
              {
                line: "const jobs = response.json.elements || [];",
                "lineNum": 3
              },
              {
                line: "",
                "lineNum": 4
              },
              {
                line: "const processedJobs = jobs.map(job => {",
                "lineNum": 5
              },
              {
                line: "  return {",
                "lineNum": 6
              },
              {
                line: "    external_id: `linkedin_${job.id}`,",
                "lineNum": 7
              },
              {
                line: "    source: 'linkedin',",
                "lineNum": 8
              },
              {
                line: "    title: job.title || '',",
                "lineNum": 9
              },
              {
                line: "    company: job.companyName || '',",
                "lineNum": 10
              },
              {
                line: "    location: job.formattedLocation || job.location || '',",
                "lineNum": 11
              },
              {
                line: "    description: job.description?.text || '',",
                "lineNum": 12
              },
              {
                line: "    url: job.applyMethod?.companyApplyUrl || job.jobUrl || '',",
                "lineNum": 13
              },
              {
                line: "    posted_date: job.listedAt ? new Date(job.listedAt) : new Date(),",
                "lineNum": 14
              },
              {
                line: "    salary_range: job.salary ? `${job.salary.amount} ${job.salary.currency}` : '',",
                "lineNum": 15
              },
              {
                line: "    raw_data: job",
                "lineNum": 16
              },
              {
                line: "  };",
                "lineNum": 17
              },
              {
                line: "});",
                "lineNum": 18
              },
              {
                line: "",
                "lineNum": 19
              },
              {
                line: "return processedJobs.map(job => ({ json: job }));",
                "lineNum": 20
              }
            ]
          },
          id: 'process-jobs',
          name: 'Process Jobs',
          type: 'n8n-nodes-base.code',
          typeVersion: 2,
          position: [ 680, 300 ]
        },
        
        // Priority Scoring - JavaScript Code
        {
          parameters: {
            jsCode: [
              {
                line: "// Priority scoring algorithm for Technical Solutions Engineer profile",
                "lineNum": 1
              },
              {
                line: "const jobs = $input.all().map(item => item.json);",
                "lineNum": 2
              },
              {
                line: "const priorityKeywords = ['solutions', 'analytics', 'data', 'automation', 'support'];",
                "lineNum": 3
              },
              {
                line: "const negativeKeywords = ['backend', 'ml', 'algorithms', 'research'];",
                "lineNum": 4
              },
              {
                line: "const userSkills = ['sql', 'postgresql', 'apis', 'python', 'cloud'];",
                "lineNum": 5
              },
              {
                line: "",
                "lineNum": 6
              },
              {
                line: "const scoreJob = (job) => {",
                "lineNum": 7
              },
              {
                line: "  const title = (job.title + ' ' + job.description).toLowerCase();",
                "lineNum": 8
              },
              {
                line: "  let score = 0.1; // Base score",
                "lineNum": 9
              },
              {
                line: "",
                "lineNum": 10
              },
              {
                line: "  // Role function match (35% weight)",
                "lineNum": 11
              },
              {
                line: "  priorityKeywords.forEach(keyword => {",
                "lineNum": 12
              },
              {
                line: "    if (title.includes(keyword.toLowerCase())) score += 0.2;",
                "lineNum": 13
              },
              {
                line: "  });",
                "lineNum": 14
              },
              {
                line: "",
                "lineNum": 15
              },
              {
                line: "  // Negative keywords",
                "lineNum": 16
              },
              {
                line: "  negativeKeywords.forEach(keyword => {",
                "lineNum": 17
              },
              {
                line: "    if (title.includes(keyword.toLowerCase())) score -= 0.15;",
                "lineNum": 18
              },
              {
                line: "  });",
                "lineNum": 19
              },
              {
                line: "",
                "lineNum": 20
              },
              {
                line: "  // Skill overlap (25% weight)",
                "lineNum": 21
              },
              {
                line: "  let skillMatches = 0;",
                "lineNum": 22
              },
              {
                line: "  userSkills.forEach(skill => {",
                "lineNum": 23
              },
              {
                line: "    if (title.includes(skill.toLowerCase())) skillMatches++;",
                "lineNum": 24
              },
              {
                line: "  });",
                "lineNum": 25
              },
              {
                line: "",
                "lineNum": 26
              },
              {
                line: "  const skillScore = skillMatches / userSkills.length;",
                "lineNum": 27
              },
              {
                line: "  score += skillScore * 0.25;",
                "lineNum": 28
              },
              {
                line: "",
                "lineNum": 29
              },
              {
                line: "  return Math.min(1, Math.max(0, score));",
                "lineNum": 30
              },
              {
                line: "};",
                "lineNum": 31
              },
              {
                line: "",
                "lineNum": 32
              },
              {
                line: "return jobs.map(job => ({",
                "lineNum": 33
              },
              {
                line: "  ...job,",
                "lineNum": 34
              },
              {
                line: "  score: scoreJob(job)",
                "lineNum": 35
              },
              {
                line: "})).sort((a, b) => b.score - a.score);",
                "lineNum": 36
              }
            ]
          },
          id: 'score-jobs',
          name: 'Score Jobs',
          type: 'n8n-nodes-base.code',
          typeVersion: 2,
          position: [ 900, 300 ]
        },
        
        // PostgreSQL Store
        {
          parameters: {
            operation: 'insert',
            table: 'job_listings',
            columns: 'external_id, source, title, company, location, description, url, posted_date, salary_range, priority_score',
            additionalFields: [
              {
                "column": "external_id",
                "jsonKey": "external_id",
                "type": "string"
              },
              {
                "column": "source",
                "jsonKey": "source",
                "type": "string"
              },
              {
                "column": "title",
                "jsonKey": "title",
                "type": "string"
              },
              {
                "column": "company",
                "jsonKey": "company",
                "type": "string"
              },
              {
                "column": "location",
                "jsonKey": "location",
                "type": "string"
              },
              {
                "column": "description",
                "jsonKey": "description",
                "type": "string"
              },
              {
                "column": "url",
                "jsonKey": "url",
                "type": "string"
              },
              {
                "column": "posted_date",
                "jsonKey": "posted_date",
                "type": "dateTime"
              },
              {
                "column": "salary_range",
                "jsonKey": "salary_range",
                "type": "string"
              },
              {
                "column": "priority_score",
                "jsonKey": "score",
                "type": "number"
              }
            ],
            options: {}
          },
          id: 'store-database',
          name: 'Store in PostgreSQL',
          type: 'n8n-nodes-base.postgres',
          typeVersion: 2,
          position: [ 1120, 300 ]
        },
        
        // IF Node - High Priority Check
        {
          parameters: {
            conditions: {
              options: [
                {
                  "value1": "={{ $json.score }}",
                  "operator": { "type": "number", "operation": "larger" },
                  "value2": 0.8,
                  "combineOperation": "any"
                }
              ]
            }
          },
          id: 'high-priority',
          name: 'High Priority?',
          type: 'n8n-nodes-base.if',
          typeVersion: 2,
          position: [ 1340, 240 ]
        },
        
        // Email Notification - High Priority
        {
          parameters: {
            fromEmail: `"n8n Job Alerts" <{{ $env.SMTP_USER }}>`,
            toEmail: '{{ $env.SMTP_USER }}',
            subject: '🚨 HIGH PRIORITY: {{ $json.title }} at {{ $json.company }}',
            text: 'High priority job match found!\n\n{{ $json.title }}\n{{ $json.company }}\nScore: {{ $json.score }}\n{{ $json.url }}',
            options: {}
          },
          id: 'email-high',
          name: 'Send High Priority Email',
          type: 'n8n-nodes-base.emailSend',
          typeVersion: 2,
          position: [ 1560, 180 ]
        },
        
        // IF Node - Medium Priority Check
        {
          parameters: {
            conditions: {
              options: [
                {
                  "value1": "={{ $json.score }}",
                  "operator": { "type": "number", "operation": "larger" },
                  "value2": 0.6,
                  "combineOperation": "any"
                }
              ]
            }
          },
          id: 'medium-priority',
          name: 'Medium Priority?',
          type: 'n8n-nodes-base.if',
          typeVersion: 2,
          position: [ 1340, 360 ]
        },
        
        // Email Digest - Medium Priority
        {
          parameters: {
            fromEmail: `"n8n Job Alerts" <{{ $env.SMTP_USER }}>`,
            toEmail: '{{ $env.SMTP_USER }}',
            subject: '🎯 Daily Job Digest',
            text: 'Medium priority jobs found today:\n\n{{ $json.title }}\n{{ $json.company }}\nScore: {{ $json.score }}',
            options: {}
          },
          id: 'email-medium',
          name: 'Send Daily Digest',
          type: 'n8n-nodes-base.emailSend',
          typeVersion: 2,
          position: [ 1560, 420 ]
        }
      ],
      connections: {
        schedule: {
          main: [ [ { node: 'linkedin-api', type: 'main', index: 0 } ]
        },
        'linkedin-api': {
          main: [ [ { node: 'process-jobs', type: 'main', index: 0 } ]
        },
        'process-jobs': {
          main: [ [ { node: 'score-jobs', type: 'main', index: 0 } ]
        },
        'score-jobs': {
          main: [ 
            [ { node: 'high-priority', type: 'main', index: 0 } ],
            [ { node: 'medium-priority', type: 'main', index: 0 } ]
          ]
        },
        'high-priority': {
          main: [ [ { node: 'email-high', type: 'main', index: 0 } ]
        },
        'medium-priority': {
          main: [ [ { node: 'email-medium', type: 'main', index: 0 } ]
        }
      },
      settings: {
        executionOrder: {
          workflow: 'v1'
        }
      },
      staticData: {},
      pinData: {},
      versionId: '1',
      meta: {
        templateCredsSetupCompleted: true,
        instanceId: 'your-instance-id'
      },
      tags: [
        {
          createdAt: '2025-01-24T12:00:00.000Z',
          updatedAt: '2025-01-24T12:00:00.000Z',
          id: 'linkedin-automation',
          name: 'Job Automation'
        }
      ]
    };

    // Create the workflow
    const createdWorkflow = await n8n.createWorkflow(linkedinWorkflow);
    
    console.log('✅ LinkedIn workflow created successfully!');
    console.log(`📋 Workflow ID: ${createdWorkflow.id}`);
    console.log(`🎯 Name: ${createdWorkflow.name}`);
    
    // Activate the workflow
    await n8n.activateWorkflow(createdWorkflow.id);
    console.log('✅ LinkedIn workflow activated!');
    
    // Get workflow execution URL
    console.log('\n🔗 Workflow Details:');
    console.log(`- ID: ${createdWorkflow.id}`);
    console.log(`- Name: ${createdWorkflow.name}`);
    console.log(`- Status: Active`);
    console.log(`- Schedule: Every 6 hours`);
    console.log(`- Nodes: ${createdWorkflow.nodes.length}`);
    console.log(`- URL: ${process.env.N8N_API_URL}/workflow/${createdWorkflow.id}`);
    
    return createdWorkflow;
    
  } catch (error) {
    console.error('❌ Failed to create LinkedIn workflow:', error.message);
    throw error;
  }
}

// Run creation if called directly
if (require.main === module) {
  createLinkedInWorkflow().catch(console.error);
}

module.exports = createLinkedInWorkflow;