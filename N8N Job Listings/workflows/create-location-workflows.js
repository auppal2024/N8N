/**
 * Create Location-Based n8n Workflows for Job Listings
 * Creates 3 workflows: Remote, Ireland, India
 * Each filters for AI/Automation and Data Analyst jobs
 */

require('dotenv').config();
const N8nAPI = require('../src/lib/n8n-api');
const DatabaseService = require('../src/lib/database-service');

class LocationWorkflowCreator {
  constructor() {
    this.n8n = new N8nAPI();
    this.db = new DatabaseService();

    // RSS Feed Sources (working feeds only)
    this.rssSources = [
      {
        name: 'RemoteOK',
        url: 'https://remoteok.io/remote-jobs.rss',
        sourceId: 'rss_remoteok',
        position: [240, 300]
      },
      {
        name: 'We Work Remotely',
        url: 'https://weworkremotely.com/remote-jobs.rss',
        sourceId: 'rss_wwr',
        position: [240, 500]
      }
    ];

    // Location configurations
    this.locations = [
      {
        name: 'Remote',
        workflowName: 'RSS Jobs - Remote (AI/Data)',
        locationRegex: 'remote|anywhere|worldwide|distributed',
        color: '#4CAF50'
      },
      {
        name: 'Ireland',
        workflowName: 'RSS Jobs - Ireland (AI/Data)',
        locationRegex: 'ireland|dublin|cork|galway|limerick',
        color: '#2196F3'
      },
      {
        name: 'India',
        workflowName: 'RSS Jobs - India (AI/Data)',
        locationRegex: 'india|bangalore|bengaluru|hyderabad|mumbai|delhi|pune|chennai|gurgaon|noida',
        color: '#FF9800'
      }
    ];

    // Job type keywords (AI/Automation/Data)
    this.jobTypeRegex = 'ai|artificial intelligence|machine learning|ml|automation|low-code|no-code|data analyst|data analysis|data scientist|business analyst|solutions engineer|technical solutions|workflow automation|rpa|business process|data engineer|analytics';
  }

  /**
   * Create workflow for a specific location
   */
  createWorkflowForLocation(locationConfig) {
    const workflow = {
      name: locationConfig.workflowName,
      active: false,
      nodes: [
        // 1. Schedule Trigger - Every 6 hours
        {
          parameters: {
            rule: {
              interval: [{ field: 'hours', hoursInterval: 6 }]
            }
          },
          id: 'schedule',
          name: 'Every 6 Hours',
          type: 'n8n-nodes-base.scheduleTrigger',
          typeVersion: 1.2,
          position: [40, 400]
        },

        // 2. RSS Feed Reader Nodes
        ...this.createRSSNodes(),

        // 3. Merge RSS feeds
        {
          parameters: {
            mode: 'append'
          },
          id: 'merge-feeds',
          name: 'Merge All Feeds',
          type: 'n8n-nodes-base.merge',
          typeVersion: 3,
          position: [440, 400]
        },

        // 4. Data Transformation
        {
          parameters: {
            mode: 'manual',
            duplicateItem: false,
            assignments: {
              assignments: [
                { id: 'a1', name: 'external_id', value: '={{ $json.source + "_" + ($json.guid ? $json.guid.substring(0, 8) : ($json.title || "").substring(0, 8)) }}', type: 'string' },
                { id: 'a2', name: 'source', value: '={{ $json.source }}', type: 'string' },
                { id: 'a3', name: 'title', value: '={{ $json.title || "" }}', type: 'string' },
                { id: 'a4', name: 'company', value: '={{ $json.company || "Unknown Company" }}', type: 'string' },
                { id: 'a5', name: 'location', value: '={{ $json.location || "' + locationConfig.name + '" }}', type: 'string' },
                { id: 'a6', name: 'country', value: '={{ $json.country || "' + locationConfig.name + '" }}', type: 'string' },
                { id: 'a7', name: 'description', value: '={{ $json.description || $json.content || "" }}', type: 'string' },
                { id: 'a8', name: 'url', value: '={{ $json.link || $json.url || "" }}', type: 'string' },
                { id: 'a9', name: 'posted_date', value: '={{ $json.pubDate || $json.date || new Date().toISOString() }}', type: 'string' },
                { id: 'a10', name: 'target_location', value: locationConfig.name, type: 'string' }
              ]
            },
            options: {}
          },
          id: 'transform-data',
          name: 'Transform RSS Data',
          type: 'n8n-nodes-base.set',
          typeVersion: 3.4,
          position: [640, 400]
        },

        // 5. Job Scoring (filters removed - scoring handles relevance)
        {
          parameters: {
            jsCode: this.getJobScoringCode(locationConfig.name),
            mode: 'runOnceForAllItems'
          },
          id: 'score-jobs',
          name: 'Score Jobs',
          type: 'n8n-nodes-base.code',
          typeVersion: 2,
          position: [840, 400]
        },

        // 6. High Priority Check (score > 0.3)
        {
          parameters: {
            conditions: {
              options: {
                caseSensitive: false,
                leftValue: ''
              },
              conditions: [
                {
                  id: 'hp1',
                  leftValue: '={{ $json.score }}',
                  rightValue: 0.3,
                  operator: { type: 'number', operation: 'gt' }
                }
              ],
              combinator: 'and'
            }
          },
          id: 'high-priority-check',
          name: 'High Priority?',
          type: 'n8n-nodes-base.if',
          typeVersion: 2,
          position: [1040, 400]
        },

        // 7. Aggregate Jobs into Single Email
        {
          parameters: {
            jsCode: this.getAggregateCode(locationConfig.name),
            mode: 'runOnceForAllItems'
          },
          id: 'aggregate-jobs',
          name: 'Aggregate Jobs',
          type: 'n8n-nodes-base.code',
          typeVersion: 2,
          position: [1240, 400]
        },

        // 8. Email Notification - Single Email with All Jobs
        {
          parameters: {
            sendTo: process.env.SMTP_USER || 'your_email@gmail.com',
            subject: `={{ $json.emailSubject }}`,
            emailType: 'text',
            text: `={{ $json.emailContent }}`,
            options: {}
          },
          id: 'email-notification',
          name: 'Send Alert',
          type: 'n8n-nodes-base.emailSend',
          typeVersion: 2,
          position: [1440, 400]
        }
      ],
      connections: this.createConnections(locationConfig)
    };

    return workflow;
  }

  /**
   * Create RSS feed reader nodes
   */
  createRSSNodes() {
    return this.rssSources.map((source, index) => ({
      parameters: {
        url: source.url,
        options: {}
      },
      id: `rss-${index}`,
      name: source.name,
      type: 'n8n-nodes-base.rssFeedRead',
      typeVersion: 1,
      position: source.position,
      continueOnFail: true
    }));
  }

  /**
   * Create workflow connections
   */
  createConnections(locationConfig) {
    const connections = {};

    // Schedule to all RSS nodes
    connections['Every 6 Hours'] = {
      main: [[
        ...this.rssSources.map(source => ({ node: source.name, type: 'main', index: 0 }))
      ]]
    };

    // RSS nodes to merge
    this.rssSources.forEach((source, i) => {
      connections[source.name] = {
        main: [[{ node: 'Merge All Feeds', type: 'main', index: i }]]
      };
    });

    // Linear flow (filters removed - scoring handles relevance)
    connections['Merge All Feeds'] = { main: [[{ node: 'Transform RSS Data', type: 'main', index: 0 }]] };
    connections['Transform RSS Data'] = { main: [[{ node: 'Score Jobs', type: 'main', index: 0 }]] };
    connections['Score Jobs'] = { main: [[{ node: 'High Priority?', type: 'main', index: 0 }]] };
    connections['High Priority?'] = { main: [[{ node: 'Aggregate Jobs', type: 'main', index: 0 }], []] };
    connections['Aggregate Jobs'] = { main: [[{ node: 'Send Alert', type: 'main', index: 0 }]] };

    return connections;
  }

  /**
   * Get job scoring code
   */
  getJobScoringCode(locationName) {
    return `
// Job scoring for ${locationName} jobs
const items = $input.all();

for (const item of items) {
  const job = item.json;
  let score = 0;
  const matchedKeywords = [];

  const titleAndDesc = ((job.title || '') + ' ' + (job.description || '')).toLowerCase();

  // AI/ML keywords
  const aiKeywords = ['ai', 'artificial intelligence', 'machine learning', 'ml', 'deep learning', 'neural network', 'llm', 'gpt', 'nlp'];
  aiKeywords.forEach(kw => {
    if (titleAndDesc.includes(kw)) { score += 0.15; matchedKeywords.push(kw); }
  });

  // Automation keywords
  const automationKeywords = ['automation', 'automate', 'workflow', 'low-code', 'no-code', 'rpa', 'n8n', 'zapier'];
  automationKeywords.forEach(kw => {
    if (titleAndDesc.includes(kw)) { score += 0.1; matchedKeywords.push(kw); }
  });

  // Data keywords
  const dataKeywords = ['data analyst', 'data analysis', 'data scientist', 'data engineer', 'analytics', 'business intelligence', 'bi'];
  dataKeywords.forEach(kw => {
    if (titleAndDesc.includes(kw)) { score += 0.12; matchedKeywords.push(kw); }
  });

  // Solutions/Technical keywords
  const techKeywords = ['solutions engineer', 'technical solutions', 'solutions architect', 'business analyst'];
  techKeywords.forEach(kw => {
    if (titleAndDesc.includes(kw)) { score += 0.1; matchedKeywords.push(kw); }
  });

  // Cap score at 1.0
  score = Math.min(score, 1.0);

  job.score = Math.round(score * 100) / 100;
  job.matchedKeywords = [...new Set(matchedKeywords)];
  job.target_location = '${locationName}';
}

return items;
    `;
  }

  /**
   * Get aggregate code to combine all jobs into single email
   */
  getAggregateCode(locationName) {
    return `
const items = $input.all();
if (items.length === 0) return [];

const jobs = items.map(i => i.json);
jobs.sort((a, b) => (b.score || 0) - (a.score || 0));
const top10 = jobs.slice(0, 10);
const nl = String.fromCharCode(10);

let content = "${locationName} JOB ALERT" + nl;
content += "Found " + jobs.length + " jobs, showing top 10" + nl + nl;

top10.forEach((job, i) => {
  content += (i+1) + ". " + (job.title || "Untitled") + nl;
  content += "   Company: " + (job.company || "Unknown") + nl;
  content += "   Score: " + (job.score || 0) + nl;
  content += "   Link: " + (job.url || "N/A") + nl + nl;
});

return [{
  json: {
    emailSubject: "[${locationName}] " + jobs.length + " Jobs - " + new Date().toLocaleString(),
    emailContent: content,
    count: jobs.length
  }
}];
    `;
  }

  /**
   * Create all location workflows
   */
  async createAllWorkflows() {
    console.log('🏗️ Creating location-based workflows...');

    const results = [];

    for (const location of this.locations) {
      try {
        console.log(`\n📍 Creating workflow for ${location.name}...`);

        const workflow = this.createWorkflowForLocation(location);
        const result = await this.n8n.createWorkflow(workflow);

        if (result.success) {
          console.log(`✅ ${location.workflowName} created (ID: ${result.workflowId})`);
          results.push({
            location: location.name,
            workflowId: result.workflowId,
            name: location.workflowName,
            success: true
          });
        } else {
          console.error(`❌ Failed to create ${location.name} workflow`);
          results.push({ location: location.name, success: false, error: result.error });
        }
      } catch (error) {
        console.error(`❌ Error creating ${location.name} workflow:`, error.message);
        results.push({ location: location.name, success: false, error: error.message });
      }
    }

    return results;
  }

  /**
   * Test connections
   */
  async testConnections() {
    console.log('🧪 Testing connections...');

    try {
      await this.n8n.testConnection();
      console.log('✅ n8n connection successful');

      console.log('📡 Testing RSS feeds...');
      for (const source of this.rssSources) {
        try {
          const response = await fetch(source.url);
          if (response.ok) {
            console.log(`✅ ${source.name}: OK`);
          } else {
            console.log(`⚠️ ${source.name}: ${response.status}`);
          }
        } catch (e) {
          console.log(`❌ ${source.name}: ${e.message}`);
        }
      }

      return true;
    } catch (error) {
      console.error('❌ Connection test failed:', error.message);
      return false;
    }
  }
}

// CLI execution
if (require.main === module) {
  const creator = new LocationWorkflowCreator();

  creator.testConnections()
    .then(success => {
      if (success) {
        return creator.createAllWorkflows();
      } else {
        throw new Error('Connection tests failed');
      }
    })
    .then(results => {
      console.log('\n🎉 Workflow creation complete!');
      console.log('\n📋 Summary:');
      results.forEach(r => {
        if (r.success) {
          console.log(`   ✅ ${r.location}: ${r.workflowId}`);
        } else {
          console.log(`   ❌ ${r.location}: ${r.error}`);
        }
      });
      console.log('\n⚠️  Remember to assign SMTP credentials to each workflow!');
      process.exit(0);
    })
    .catch(error => {
      console.error('💥 Failed:', error.message);
      process.exit(1);
    });
}

module.exports = LocationWorkflowCreator;
