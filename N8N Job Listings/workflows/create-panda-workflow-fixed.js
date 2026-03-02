/**
 * Create PandaExtract n8n Workflow - FIXED VERSION
 * Resolves JSON syntax issues
 */

require('dotenv').config();
const { N8nAPI } = require('../src/lib/n8n-api');
const { DatabaseService } = require('../src/lib/database-service');
const { PandaExtractAPI } = require('../src/lib/pandaextract-api');
const { LinkedInPremiumScraper } = require('../src/lib/linkedin-premium-scraper');
const { JobScorer } = require('../src/lib/job-scorer');

class PandaWorkflowCreator {
  constructor() {
    this.n8n = new N8nAPI();
    this.db = new DatabaseService();
    this.pandaExtract = new PandaExtractAPI();
    this.scraper = new LinkedInPremiumScraper();
    this.scorer = new JobScorer();
  }

  async createPandaWorkflow() {
    console.log('🏗️ Creating PandaExtract n8n workflow (FIXED)...');
    
    try {
      await this.n8n.connect();
      
      // Define the complete workflow structure
      const workflow = {
        name: 'PandaExtract LinkedIn Job Scraper',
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
            }
          },
          id: 'schedule',
          name: 'Every 6 Hours',
          type: 'n8n-nodes-base.scheduleTrigger',
          typeVersion: 1,
          position: [ 240, 300 ]
          },
          
          // PandaExtract API - Web Scraping
          {
            parameters: {
              url: process.env.PANDAEXTRACT_API_URL + '/scraper/linkedin/run',
              sendHeaders: true,
              headerParameters: {
                parameters: [
                  {
                    name: 'X-API-KEY',
                    value: process.env.PANDAEXTRACT_LICENSE_KEY
                  }
                ]
              },
              sendBody: true,
              bodyContentTypeJson: true,
              jsonBody: JSON.stringify({
                authentication: {
                  type: "premium",
                  email: process.env.LINKEDIN_EMAIL,
                  password: process.env.LINKEDIN_PASSWORD
                },
                search: {
                  keywords: ["Technical Solutions Engineer", "Data Analyst", "Platform Support"],
                  locations: ["India", "Ireland"],
                  experience_levels: ["Entry", "Associate"],
                  max_results: 50,
                  posted_within_hours: 24
                },
                extraction: {
                  fields: ["title", "company", "location", "description", "requirements", "skills", "experience", "salary", "posted_date", "url", "job_id"],
                  remove_duplicates: true,
                  structured_data: true
                },
                anti_detection: {
                  random_delays: true,
                  browser_rotation: true,
                  natural_patterns: true,
                  premium_simulation: true
                }
              })
            }
          },
          id: 'pandaextract-api',
          name: 'PandaExtract LinkedIn Scraper',
          type: 'n8n-nodes-base.httpRequest',
          typeVersion: 4,
          position: [ 460, 300 ]
          },
          
          // Wait for PandaExtract Results
          {
            parameters: {
              amount: 60,
              unit: 'seconds'
            }
          },
          id: 'wait-for-results',
          name: 'Wait for PandaExtract',
          type: 'n8n-nodes-base.wait',
          typeVersion: 1,
          position: [ 680, 300 ]
          },
          
          // Get Results from PandaExtract
          {
            parameters: {
              url: process.env.PANDAEXTRACT_API_URL + '/scraper/results/{{ $json.scrape_id }}',
              sendHeaders: true,
              headerParameters: {
                parameters: [
                  {
                    name: 'X-API-KEY',
                    value: process.env.PANDAEXTRACT_LICENSE_KEY
                  }
                ]
              },
              options: {}
            }
          },
          id: 'get-results',
          name: 'Get PandaExtract Results',
          type: 'n8n-nodes-base.httpRequest',
          typeVersion: 4,
          position: [ 900, 300 ]
          },
          
          // Process Results - JavaScript
          {
            parameters: {
              jsCode: [
                  {
                    line: "// Process PandaExtract results and prepare for scoring",
                    lineNum": 1
                  },
                  {
                    line: "const response = $input.all()[0];",
                    lineNum": 2
                  },
                  {
                    line: "if (response.json && response.json.status === 'completed') {",
                    lineNum": 3
                  },
                  {
                    line: "  const jobs = response.json.results || [];",
                    lineNum": 4
                  },
                  {
                    line: "",
                    lineNum": 5
                  },
                  {
                    line: "  const processedJobs = jobs.map(job => ({",
                    lineNum": 6
                  },
                  {
                    line: "    external_id: job.job_id || job.url,",
                    lineNum": 7
                  },
                  {
                    line: "    source: 'pandaextract_linkedin',",
                    lineNum": 8
                  },
                  {
                    line: "    title: job.title || '',",
                    lineNum": 9
                  },
                  {
                    line: "    company: job.company || '',",
                    lineNum": 10
                  },
                  {
                    line: "    location: job.location || '',",
                    lineNum": 11
                  },
                  {
                    line: "    country: job.country || '',",
                    lineNum": 12
                  },
                  {
                    line: "    description: job.description || '',",
                    lineNum": 13
                  },
                  {
                    line: "    url: job.url || '',",
                    lineNum": 14
                  },
                  {
                    line: "    posted_date: job.posted_date ? new Date(job.posted_date) : new Date(),",
                    lineNum": 15
                  },
                  {
                    line: "    salary_range: job.salary ? `${job.salary.min || job.salary.amount}-${job.salary.max || job.salary.amount}` : '',",
                    lineNum": 16
                  },
                  {
                    line: "    skills: job.skills || [],",
                    lineNum": 17
                  },
                  {
                    line: "    experience_range: job.experience || 'Not specified',",
                    lineNum": 18
                  },
                  {
                    line: "    min_experience: job.min_experience || null,",
                    lineNum": 19
                  },
                  {
                    line: "    max_experience: job.min_experience ? job.min_experience + 2 : null,",
                    lineNum": 20
                  },
                  {
                    line: "    role_type: job.role_type || 'technical_role',",
                    lineNum": 21
                  },
                  {
                    line: "    remote_option: job.remote_option || false,",
                    lineNum": 22
                  },
                  {
                    line: "    company_size: job.company_size || '',",
                    lineNum": 23
                  },
                  {
                    line: "    raw_data: job",
                    lineNum": 24
                  },
                  {
                    line: "  }));",
                    lineNum": 25
                  },
                  {
                    line: "",
                    lineNum": 26
                  },
                  {
                    line: "  return processedJobs.map(job => ({ json: job }));",
                    lineNum": 27
                  }
                ]
            }
          },
          id: 'process-results',
          name: 'Process PandaExtract Results',
          type: 'n8n-nodes-base.code',
          typeVersion: 2,
          position: [ 1120, 300 ]
          },
          
          // Job Scoring - Using Your Custom Algorithm
          {
            parameters: {
              jsCode: [
                  {
                    line: "// Priority scoring for Technical Solutions Engineer profile",
                    lineNum": 1
                  },
                  {
                    line: "const jobs = $input.all().map(item => item.json);",
                    lineNum": 2
                  },
                  {
                    line: "const priorityKeywords = ['solutions', 'analytics', 'data', 'automation', 'support'];",
                    lineNum": 3
                  },
                  {
                    line: "const negativeKeywords = ['backend', 'ml', 'algorithms', 'research'];",
                    lineNum": 4
                  },
                  {
                    line: "const userSkills = ['sql', 'postgresql', 'apis', 'python', 'cloud'];",
                    lineNum": 5
                  },
                  {
                    line: "",
                    lineNum": 6
                  },
                  {
                    line: "const scoreJob = (job) => {",
                    lineNum": 7
                  },
                  {
                    line: "  const title = (job.title + ' ' + job.description).toLowerCase();",
                    lineNum": 8
                  },
                  {
                    line: "  let score = 0.1; // Base score",
                    lineNum": 9
                  },
                  {
                    line: "",
                    lineNum": 10
                  },
                  {
                    line: "  // Role function match (35% weight)",
                    lineNum": 11
                  },
                  {
                    line: "  priorityKeywords.forEach(keyword => {",
                    lineNum": 12
                  },
                  {
                    line: "    if (title.includes(keyword.toLowerCase())) score += 0.2;",
                    lineNum": 13
                  },
                  {
                    line: "  });",
                    lineNum": 14
                  },
                  {
                    line: "",
                    lineNum": 15
                  },
                  {
                    line: "  // Negative keywords",
                    lineNum": 16
                  },
                  {
                    line: "  negativeKeywords.forEach(keyword => {",
                    lineNum": 17
                  },
                  {
                    line: "    if (title.includes(keyword.toLowerCase())) score -= 0.15;",
                    lineNum": 18
                  },
                  {
                    line: "  });",
                    lineNum": 19
                  },
                  {
                    line: "",
                    lineNum": 20
                  },
                  {
                    line: "  // Skill overlap (25% weight)",
                    lineNum": 21
                  },
                  {
                    line: "  let skillMatches = 0;",
                    lineNum": 22
                  },
                  {
                    line: "  userSkills.forEach(skill => {",
                    lineNum": 23
                  },
                  {
                    line: "    if (title.includes(skill.toLowerCase())) skillMatches++;",
                    lineNum": 24
                  },
                  {
                    line: "  });",
                    lineNum": 25
                  },
                  {
                    line: "",
                    lineNum": 26
                  },
                  {
                    line: "  const skillScore = skillMatches / userSkills.length;",
                    lineNum": 27
                  },
                  {
                    line: "  score += skillScore * 0.25;",
                    lineNum": 28
                  },
                  {
                    line: "",
                    lineNum": 29
                  },
                  {
                    line: "  return Math.min(1, Math.max(0, score));",
                    lineNum": 30
                  },
                  {
                    line: "  };",
                    lineNum": 31
                  },
                  {
                    line: "",
                    lineNum": 32
                  },
                  {
                    line: "  return jobs.map(job => ({",
                    lineNum": 33
                  },
                  {
                    line: "    ...job,",
                    lineNum": 34
                  },
                  {
                    line: "    score: scoreJob(job)",
                    lineNum": 35
                  },
                  {
                    line: "  }));",
                    lineNum": 36
                  },
                  {
                    line: "",
                    lineNum": 37
                  },
                  {
                    line: "}).sort((a, b) => b.score - a.score));",
                    lineNum": 38
                  }
                ]
            }
          },
          id: 'score-jobs',
          name: 'Score Jobs',
          type: 'n8n-nodes-base.code',
          typeVersion: 2,
          position: [ 1340, 300 ]
          },
          
          // Store in PostgreSQL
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
            }
          },
          id: 'store-database',
          name: 'Store in PostgreSQL',
          type: 'n8n-nodes-base.postgres',
          typeVersion: 2,
          position: [ 1560, 300 ]
          },
          
          // High Priority Check (>80%)
          {
            parameters: {
              conditions: {
                options: [
                  {
                    value1: "={{ $json.score }}",
                    operator: { "type": "number", "operation": "larger" },
                    value2": 0.8,
                    "combineOperation": "any"
                  }
                ]
              }
            }
          },
          id: 'high-priority',
          name: 'High Priority?',
          type: 'n8n-nodes-base.if',
          typeVersion: 2,
          position: [ 1780, 240 ]
          },
          
          // High Priority Email
          {
            parameters: {
              fromEmail: `"n8n Job Alerts" <{{ $env.SMTP_USER }}>`,
              toEmail: '{{ $env.SMTP_USER }}',
              subject: '🚨 HIGH PRIORITY: {{ $json.title }} at {{ $json.company }}',
              text: 'High priority job match found via PandaExtract!\n\n{{ $json.title }}\n{{ $json.company }}\nScore: {{ $json.score }}\n{{ $json.url }}'
            }
          },
          id: 'email-high',
          name: 'Send High Priority Email',
          type: 'n8n-nodes-base.emailSend',
          typeVersion: 2,
          position: [ 2000, 180 ]
          },
          
          // Medium Priority Check (>60%)
          {
            parameters: {
              conditions: {
                options: [
                  {
                    value1: "={{ $json.score }}",
                    operator: { "type": "number", "operation": "larger" },
                    value2": 0.6,
                    "combineOperation": "any"
                  }
                ]
              }
            }
          },
          id: 'medium-priority',
          name: 'Medium Priority?',
          type: 'n8n-nodes-base.if',
          typeVersion: 2,
          position: [ 1780, 360 ]
          },
          
          // Daily Digest Email (all medium priority jobs)
          {
            parameters: {
              fromEmail: `"n8n Job Alerts" <{{ $env.SMTP_USER }}>`,
              toEmail: '{{ $env.SMTP_USER }}',
              subject: '🎯 Daily Job Digest - PandaExtract Results',
              text: 'Medium priority jobs found today via PandaExtract:\n\nTotal: {{ $json.length }} jobs found'
            }
          },
          id: 'email-digest',
          name: 'Send Daily Digest',
          type: 'n8n-nodes-base.emailSend',
          typeVersion: 2,
          position: [ 2000, 420 ]
          }
        ],
      connections: {
        schedule: {
          main: [ { node: 'pandaextract-api', type: 'main', index: 0 } ]
        },
        'pandaextract-api': {
          main: [ { node: 'wait-for-results', type: 'main', index: 0 } ]
        },
        'wait-for-results': {
          main: [ { node: 'get-results', type: 'main', index: 0 } ]
        },
        'get-results': {
          main: [ { node: 'process-results', type: 'main', index: 0 } ]
        },
        'process-results': {
          main: [ { node: 'score-jobs', type: 'main', index: 0 } ]
        },
        'score-jobs': {
          main: [ 
            { node: 'high-priority', type: 'main', index: 0 },
            { node: 'medium-priority', type: 'main', index: 1 }
          ]
        },
        'high-priority': {
          main: [ { node: 'email-high', type: 'main', index: 0 } ]
        },
        'medium-priority': {
          main: [ { node: 'email-digest', type: 'main', index: 0 } ]
        },
        'store-database': {
          main: [ { node: 'store-database', type: 'main', index: 0 } ]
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
        instanceId: 'pandaextract-workflow-v2'
      },
      tags: [
        {
          createdAt: '2025-01-24T12:00:00.000Z',
          updatedAt: '2025-01-24T12:00:00.000Z',
          id: 'pandaextract-linkedin',
          name: 'LinkedIn Job Automation'
        }
      ]
    };

    // Create workflow
    const createdWorkflow = await this.n8n.createWorkflow(pandaWorkflow);
    
    console.log('✅ PandaExtract n8n workflow created successfully!');
    console.log(`📋 Workflow ID: ${createdWorkflow.id}`);
    console.log(`🎯 Name: ${createdWorkflow.name}`);
    console.log(`🔧 Status: ${createdWorkflow.active ? 'Active' : 'Inactive'}`);
    
    // Activate workflow
    if (createdWorkflow.id) {
      await this.n8n.activateWorkflow(createdWorkflow.id);
      console.log('✅ PandaExtract workflow activated!');
    } else {
      console.log('❌ Failed to activate workflow');
    }
    
    return createdWorkflow;
    
  } catch (error) {
    console.error('❌ Failed to create PandaExtract workflow:', error.message);
    throw error;
  }
}

// Run creation if called directly
if (require.main === module) {
  createPandaWorkflow().catch(console.error);
}

module.exports = PandaWorkflowCreator;