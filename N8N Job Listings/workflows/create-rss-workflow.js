/**
 * Create RSS-based n8n Workflow for Job Listings
 * Targets: Remote opportunities, Ireland (Master's), India (2-3 years AI/automation)
 * Sources: GitHub Jobs, Stack Overflow Jobs, RemoteOK, We Work Remotely
 */

require('dotenv').config();
const N8nAPI = require('../src/lib/n8n-api');
const DatabaseService = require('../src/lib/database-service');

class RSSWorkflowCreator {
  constructor() {
    this.n8n = new N8nAPI();
    this.db = new DatabaseService();
    
    // RSS Feed Sources Configuration
    this.rssSources = [
      {
        name: 'GitHub Jobs',
        url: 'https://jobs.github.com/rss',
        sourceId: 'rss_github',
        position: [240, 200]
      },
      {
        name: 'Stack Overflow Jobs',
        url: 'https://stackoverflow.com/jobs/feed',
        sourceId: 'rss_stackoverflow',
        position: [240, 400]
      },
      {
        name: 'RemoteOK',
        url: 'https://remoteok.io/remote-jobs.rss',
        sourceId: 'rss_remoteok',
        position: [240, 600]
      },
      {
        name: 'We Work Remotely',
        url: 'https://weworkremotely.com/remote-jobs.rss',
        sourceId: 'rss_wwr',
        position: [240, 800]
      }
    ];
  }

  /**
   * Create the complete RSS workflow
   */
  async createRSSWorkflow() {
    console.log('🏗️ Creating RSS-based n8n workflow...');
    
    const workflow = {
      name: 'RSS Job Listings - Remote/Ireland/India',
      active: true,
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
          position: [40, 300]
        },

        // 2. RSS Feed Reader Nodes (4 parallel)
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
                { id: 'a1', name: 'external_id', value: '={{ $json.source + "_" + ($json.guid ? $json.guid.substring(0, 8) : $json.title.substring(0, 8)) }}', type: 'string' },
                { id: 'a2', name: 'source', value: '={{ $json.source }}', type: 'string' },
                { id: 'a3', name: 'title', value: '={{ $json.title }}', type: 'string' },
                { id: 'a4', name: 'company', value: '={{ $json.company || "Unknown Company" }}', type: 'string' },
                { id: 'a5', name: 'location', value: '={{ $json.location || "Remote" }}', type: 'string' },
                { id: 'a6', name: 'country', value: '={{ $json.country || "Unknown" }}', type: 'string' },
                { id: 'a7', name: 'description', value: '={{ $json.description }}', type: 'string' },
                { id: 'a8', name: 'url', value: '={{ $json.link || $json.url }}', type: 'string' },
                { id: 'a9', name: 'posted_date', value: '={{ $json.pubDate || $json.date }}', type: 'string' },
                { id: 'a10', name: 'skills', value: '={{ $json.skills || [] }}', type: 'string' }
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

        // 5. Location & Keyword Filter
        {
          parameters: {
            conditions: {
              options: {
                caseSensitive: false,
                leftValue: ''
              },
              conditions: [
                {
                  id: 'c1',
                  leftValue: '={{ $json.title + " " + $json.description }}',
                  rightValue: '(ai|automation|low-code|no-code|vibe coder|technical solutions|solutions engineer)',
                  operator: { type: 'string', operation: 'regex' }
                },
                {
                  id: 'c2',
                  leftValue: '={{ $json.location + " " + $json.description }}',
                  rightValue: '(remote|ireland|india|dublin|bangalore|bengaluru)',
                  operator: { type: 'string', operation: 'regex' }
                }
              ],
              combinator: 'and'
            }
          },
          id: 'filter-jobs',
          name: 'Filter AI/Automation Jobs',
          type: 'n8n-nodes-base.if',
          typeVersion: 2,
          position: [840, 400]
        },

        // 6. Job Scoring
        {
          parameters: {
            jsCode: this.getJobScoringCode(),
            mode: 'runOnceForAllItems'
          },
          id: 'score-jobs',
          name: 'Score Jobs',
          type: 'n8n-nodes-base.code',
          typeVersion: 2,
          position: [1040, 400]
        },

        // 7. Store in Database
        {
          parameters: {
            operation: 'insert',
            table: 'job_listings',
            columns: 'external_id, source, title, company, location, country, description, url, posted_date, salary_range, skills, priority_score, experience_range, role_type, remote_option, company_size',
            values: '={{ $json.external_id }}, {{ $json.source }}, {{ $json.title }}, {{ $json.company }}, {{ $json.location }}, {{ $json.country }}, {{ $json.description }}, {{ $json.url }}, {{ $json.posted_date }}, {{ $json.salary_range || "Not specified" }}, {{ JSON.stringify($json.skills) }}, {{ $json.score }}, {{ $json.experience_range || "2-3 years" }}, {{ $json.role_type || "full_time" }}, {{ $json.remote_option || false }}, {{ $json.company_size || "Unknown" }}'
          },
          id: 'store-jobs',
          name: 'Store in Database',
          type: 'n8n-nodes-base.postgres',
          typeVersion: 1,
          position: [1240, 400]
        },

        // 8. Create Match Record
        {
          parameters: {
            operation: 'insert',
            table: 'job_matches',
            columns: 'job_listing_id, match_score, breakdown, matched_skills, matched_keywords, match_reasoning',
            values: '={{ $json.id }}, {{ $json.score }}, {{ JSON.stringify($json.breakdown) }}, {{ JSON.stringify($json.matchedSkills) }}, {{ JSON.stringify($json.matchedKeywords) }}, {{ $json.reasoning || "Automated RSS job scoring" }}'
          },
          id: 'create-match',
          name: 'Create Match Record',
          type: 'n8n-nodes-base.postgres',
          typeVersion: 1,
          position: [1440, 400]
        },

        // 9. High Priority Notification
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
                  rightValue: 0.8,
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
          position: [1640, 300]
        },

        // 10. Email Notification for High Priority
        {
          parameters: {
            subject: 'High-Priority Job Alert: {{ $json.title }} at {{ $json.company }}',
            body: 'A high-scoring job match has been found:\n\nTitle: {{ $json.title }}\nCompany: {{ $json.company }}\nLocation: {{ $json.location }}\nScore: {{ $json.score }}\nDescription: {{ $json.description.substring(0, 200) }}...\n\nLink: {{ $json.url }}\n\nMatched Skills: {{ $json.matchedSkills.join(", ") }}',
            toEmail: process.env.SMTP_USER || 'your_email@gmail.com',
            replyTo: process.env.SMTP_USER
          },
          id: 'email-notification',
          name: 'Send High Priority Alert',
          type: 'n8n-nodes-base.emailSend',
          typeVersion: 1,
          position: [1840, 200]
        }
      ],
      connections: this.createConnections()
    };

    try {
      console.log('📡 Creating RSS workflow in n8n...');
      
      // Test n8n connection first
      await this.n8n.testConnection();
      
      // Create the workflow
      const result = await this.n8n.createWorkflow(workflow);
      
      if (result.success) {
        console.log('✅ RSS workflow created successfully!');
        console.log(`📊 Workflow ID: ${result.workflowId}`);
        console.log(`🔄 Schedule: Every 6 hours`);
        console.log(`📡 RSS Sources: ${this.rssSources.length} feeds`);
        console.log(`🎯 Target: Remote + Ireland + India AI/Automation jobs`);
        
        return {
          success: true,
          workflowId: result.workflowId,
          sources: this.rssSources.length,
          schedule: 'Every 6 hours'
        };
      } else {
        throw new Error('Failed to create RSS workflow');
      }
      
    } catch (error) {
      console.error('❌ Failed to create RSS workflow:', error.message);
      throw error;
    }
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
   * Uses node names (not IDs) and double-nested array format for n8n v1.0+
   */
  createConnections() {
    const connections = {};

    // Schedule to all RSS nodes (parallel execution)
    connections['Every 6 Hours'] = {
      main: [[
        { node: 'GitHub Jobs', type: 'main', index: 0 },
        { node: 'Stack Overflow Jobs', type: 'main', index: 0 },
        { node: 'RemoteOK', type: 'main', index: 0 },
        { node: 'We Work Remotely', type: 'main', index: 0 }
      ]]
    };

    // RSS nodes to merge (each connects to different input of merge)
    this.rssSources.forEach((source, i) => {
      connections[source.name] = {
        main: [[{ node: 'Merge All Feeds', type: 'main', index: i }]]
      };
    });

    // Linear flow connections using node names
    const linearFlow = [
      { from: 'Merge All Feeds', to: 'Transform RSS Data' },
      { from: 'Transform RSS Data', to: 'Filter AI/Automation Jobs' },
      { from: 'Filter AI/Automation Jobs', to: 'Score Jobs', outputIndex: 0 }, // true branch
      { from: 'Score Jobs', to: 'Store in Database' },
      { from: 'Store in Database', to: 'Create Match Record' },
      { from: 'Create Match Record', to: 'High Priority?' }
    ];

    linearFlow.forEach(conn => {
      connections[conn.from] = {
        main: [[{ node: conn.to, type: 'main', index: 0 }]]
      };
    });

    // High priority branch (IF node true output -> email)
    connections['High Priority?'] = {
      main: [
        [{ node: 'Send High Priority Alert', type: 'main', index: 0 }], // true branch
        [] // false branch (no connection)
      ]
    };

    return connections;
  }

  /**
   * Get job scoring code for the Code node
   */
  getJobScoringCode() {
    return `
// Job scoring for RSS-based job listings
// Target: Technical Solutions Engineer profile
// Focus: AI/automation, low-code/no-code, remote/Ireland/India

const items = $input.all();

for (const item of items) {
  const job = item.json;
  let score = 0;
  const breakdown = {
    keywords: 0,
    location: 0,
    experience: 0,
    skills: 0,
    remoteBonus: 0
  };
  
  const matchedSkills = [];
  const matchedKeywords = [];
  
  // Target keywords for AI/automation roles
  const targetKeywords = [
    'ai', 'artificial intelligence', 'machine learning', 'ml',
    'automation', 'automate', 'low-code', 'no-code', 'vibe coder',
    'technical solutions', 'solutions engineer', 'solutions architect',
    'workflow automation', 'rpa', 'business process automation'
  ];
  
  // Location scoring (with null checks)
  const titleAndDesc = ((job.title || '') + ' ' + (job.description || '')).toLowerCase();
  const locationText = ((job.location || '') + ' ' + (job.description || '')).toLowerCase();

  if (locationText.includes('remote') || (job.title || '').toLowerCase().includes('remote')) {
    breakdown.location += 0.15;
    matchedKeywords.push('Remote');
  }
  
  if (locationText.includes('ireland') || locationText.includes('dublin')) {
    breakdown.location += 0.15;
    matchedKeywords.push('Ireland');
  }
  
  if (locationText.includes('india') || locationText.includes('bangalore') || 
      locationText.includes('bengaluru') || locationText.includes('hyderabad')) {
    breakdown.location += 0.1;
    matchedKeywords.push('India');
  }
  
  // Keyword matching
  targetKeywords.forEach(keyword => {
    if (titleAndDesc.includes(keyword.toLowerCase())) {
      breakdown.keywords += 0.05;
      matchedKeywords.push(keyword);
    }
  });
  
  // Experience level detection (with null checks)
  const descLower = (job.description || '').toLowerCase();
  if (descLower.includes('2-3 years') ||
      descLower.includes('2 years') ||
      descLower.includes('3 years')) {
    breakdown.experience += 0.1;
    matchedKeywords.push('Experience Match');
  }

  if (descLower.includes('master') ||
      descLower.includes('graduate') ||
      descLower.includes('entry level')) {
    breakdown.experience += 0.05;
    matchedKeywords.push('Student Level');
  }
  
  // Skills matching
  const targetSkills = [
    'javascript', 'python', 'api', 'integration', 'n8n', 'zapier',
    'workflow', 'automation', 'ai', 'ml', 'cloud', 'aws', 'azure',
    'low-code', 'no-code', 'power platform', 'salesforce'
  ];
  
  targetSkills.forEach(skill => {
    if (titleAndDesc.includes(skill.toLowerCase())) {
      breakdown.skills += 0.03;
      matchedSkills.push(skill);
    }
  });
  
  // Calculate total score
  score = Object.values(breakdown).reduce((sum, val) => sum + val, 0);
  
  // Cap at 1.0 and give bonus for RSS source (reliable)
  score = Math.min(score * 1.1, 1.0);
  
  // Create reasoning
  const reasoning = matchedKeywords.length > 0 
    ? \`Matched keywords: \${matchedKeywords.join(', ')}\`
    : 'General technical role';
  
  // Update job object
  job.score = Math.round(score * 100) / 100;
  job.breakdown = breakdown;
  job.matchedSkills = matchedSkills;
  job.matchedKeywords = matchedKeywords;
  job.reasoning = reasoning;
  job.skills = matchedSkills;
  job.remote_option = locationText.includes('remote') || (job.title || '').toLowerCase().includes('remote');
  job.experience_range = matchedKeywords.includes('Student Level') ? 'Student' : '2-3 years';
  job.role_type = 'full_time';
  job.company_size = job.company_size || 'Unknown';
  job.salary_range = job.salary_range || 'Not specified';
  job.country = job.country || detectCountry(locationText);
}

function detectCountry(text) {
  if (text.includes('ireland') || text.includes('dublin')) return 'Ireland';
  if (text.includes('india') || text.includes('bangalore') || text.includes('bengaluru')) return 'India';
  if (text.includes('remote')) return 'Remote';
  return 'Unknown';
}

return items;
    `;
  }

  /**
   * Test RSS workflow components
   */
  async testRSSWorkflow() {
    console.log('🧪 Testing RSS workflow components...');
    
    try {
      // Test database connection
      await this.db.connect();
      console.log('✅ Database connection successful');
      
      // Test n8n connection
      await this.n8n.testConnection();
      console.log('✅ n8n connection successful');
      
      // Test RSS feed accessibility (sample test)
      console.log('📡 Testing RSS feed accessibility...');
      const testUrls = this.rssSources.map(s => s.url);
      
      for (const url of testUrls) {
        try {
          const response = await fetch(url);
          if (response.ok) {
            console.log(`✅ RSS feed accessible: ${url}`);
          } else {
            console.log(`⚠️ RSS feed issue: ${url} - ${response.status}`);
          }
        } catch (error) {
          console.log(`❌ RSS feed error: ${url} - ${error.message}`);
        }
      }
      
      return true;
      
    } catch (error) {
      console.error('❌ RSS workflow test failed:', error.message);
      return false;
    } finally {
      await this.db.close();
    }
  }
}

// CLI execution
if (require.main === module) {
  const workflowCreator = new RSSWorkflowCreator();
  
  workflowCreator.testRSSWorkflow()
    .then(success => {
      if (success) {
        console.log('🚀 Creating RSS workflow...');
        return workflowCreator.createRSSWorkflow();
      } else {
        throw new Error('RSS workflow tests failed');
      }
    })
    .then(result => {
      console.log('🎉 RSS workflow implementation complete!');
      console.log('📋 Workflow Summary:');
      console.log(`   - Sources: ${result.sources} RSS feeds`);
      console.log(`   - Schedule: Every 6 hours`);
      console.log(`   - Target: Remote/Ireland/India AI/Automation roles`);
      console.log(`   - ID: ${result.workflowId}`);
      process.exit(0);
    })
    .catch(error => {
      console.error('💥 RSS workflow creation failed:', error.message);
      process.exit(1);
    });
}

module.exports = RSSWorkflowCreator;