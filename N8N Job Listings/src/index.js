/**
 * n8n Job Listings System - Main Entry Point
 * VS Code Development Environment
 */

require("dotenv").config();
const { N8nAPI } = require("./lib/n8n-api");
const { LinkedInAPI } = require("./lib/linkedin-api");
const { EmailService } = require("./lib/email-service");
const { DatabaseService } = require("./lib/database-service");
const { JobScorer } = require("./lib/job-scorer");
const logger = require("./lib/logger");
const errorHandler = require("./lib/error-handler");

class JobListingsSystem {
  constructor() {
    this.n8n = new N8nAPI();
    this.linkedin = new LinkedInAPI();
    this.email = new EmailService();
    this.db = new DatabaseService();
    this.scorer = new JobScorer();

    this.isRunning = false;
  }

  async initialize() {
    logger.info("🚀 Initializing n8n Job Listings System...");

    try {
      await this.db.connect();
      await this.n8n.testConnection();
      logger.info("✅ Database and n8n connections established");

      return true;
    } catch (error) {
      logger.error(`❌ Initialization failed: ${error.message}`);
      throw error;
    }
  }

  async startJobSearch() {
    logger.info("🔍 Starting LinkedIn job search...");

    try {
      // Step 1: Fetch jobs from LinkedIn
      const jobs = await this.linkedin.fetchJobs({
        keywords: [
          "Technical Solutions Engineer",
          "Data Analyst",
          "Platform Support",
        ],
        locations: ["India", "Ireland"],
        experienceLevel: ["Entry", "Associate"],
        limit: 50,
      });

      logger.info(`📊 Found ${jobs.length} jobs from LinkedIn`);

      // Step 2: Score jobs
      const scoredJobs = this.scorer.scoreJobs(jobs);
      const maxScore =
        scoredJobs.length > 0 ? Math.max(...scoredJobs.map((j) => j.score)) : 0;
      logger.info(`🎯 Scored jobs, highest: ${maxScore}`);

      // Step 3: Store in database
      await this.db.storeJobs(scoredJobs);

      // Step 4: Send notifications
      await this.sendNotifications(scoredJobs);

      return scoredJobs;
    } catch (error) {
      logger.error(`❌ Job search failed: ${error.message}`);
      throw error;
    }
  }

  async sendNotifications(jobs) {
    const highPriority = jobs.filter((job) => job.score >= 0.8);
    const mediumPriority = jobs.filter(
      (job) => job.score >= 0.6 && job.score < 0.8,
    );

    logger.info(
      `📧 High priority: ${highPriority.length}, Medium: ${mediumPriority.length}`,
    );

    // Send email digest
    await this.email.sendJobDigest({
      highPriority,
      mediumPriority,
      total: jobs.length,
    });

    logger.info("✅ Email notifications sent");
  }

  async runScheduledSearch() {
    if (this.isRunning) {
      logger.warn("⚠️ Job search already in progress");
      return;
    }

    this.isRunning = true;

    try {
      await this.startJobSearch();
    } catch (error) {
      logger.error(`❌ Scheduled job search failed: ${error.message}`);
    } finally {
      this.isRunning = false;
    }
  }

  async start() {
    await this.initialize();
    
    logger.info('🎉 n8n Job Listings System started successfully!');
    logger.info('📋 Available commands:');
    logger.info('  npm run test:connection - Test n8n connection');
    logger.info('  npm run test:linkedin - Test LinkedIn API');
    logger.info('  npm run create:workflow - Create new workflow');
    logger.info('  npm run deploy - Deploy workflow to n8n');
    
    // Start development mode
    if (process.env.NODE_ENV === 'development') {
      logger.info('\n🔧 Development mode active');
      return;
    }
  }

  }
}

// Start the system if run directly
if (require.main === module) {
  const system = new JobListingsSystem();
  system.start().catch(console.error);
}

module.exports = JobListingsSystem;
