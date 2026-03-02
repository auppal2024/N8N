/**
 * n8n API Configuration
 */

const config = {
  apiUrl: process.env.N8N_API_URL || 'http://localhost:5678',
  apiKey: process.env.N8N_API_KEY || '',
  timeout: 30000,
  retries: 3,
  retryDelay: 1000,
  
  // Workflow configuration
  workflows: {
    linkedinScraper: {
      name: 'LinkedIn Job Scraper',
      active: true,
      schedule: '0 */6 * * *', // Every 6 hours
      settings: {
        rateLimit: 100,
        timeout: 30000,
        retryAttempts: 2
      }
    },
    emailNotifications: {
      name: 'Job Notification Email',
      active: true,
      schedule: '0 8 * * *', // Daily at 8 AM
      settings: {
        smtpProvider: 'gmail',
        threshold: 0.6
      }
    }
  }
};

module.exports = config;