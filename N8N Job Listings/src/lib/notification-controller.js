/**
 * Notification Controller
 * Manages job notification logic based on master email switch
 *
 * Two modes:
 * 1. Batch Mode (IMMEDIATE_EMAIL_MODE=false): Store notifications for 6-hour digest
 * 2. Immediate Mode (IMMEDIATE_EMAIL_MODE=true): Send emails immediately for high-priority jobs (score >= 0.8)
 */

const EmailService = require("./email-service");
const DatabaseService = require("./database-service");
const logger = require("./logger");
const axios = require("axios");
require("dotenv").config();

class NotificationController {
  constructor() {
    this.emailService = new EmailService();
    this.dbService = new DatabaseService();
    this.webhookUrl = process.env.N8N_WEBHOOK_URL || null;
    this.immediateMode = process.env.IMMEDIATE_EMAIL_MODE === "true";
    this.emailThreshold = parseFloat(
      process.env.EMAIL_NOTIFICATION_THRESHOLD || "0.6",
    );
    this.highPriorityThreshold = parseFloat(
      process.env.SLACK_NOTIFICATION_THRESHOLD || "0.8",
    );
  }

  /**
   * Initialize services
   */
  async initialize() {
    await this.emailService.initialize();
    await this.dbService.connect();
    logger.info(
      `[NotificationController] Initialized in ${this.immediateMode ? "IMMEDIATE" : "BATCH"} mode`,
    );
    logger.info(
      `[NotificationController] Email threshold: ${this.emailThreshold}`,
    );
    logger.info(
      `[NotificationController] High priority threshold: ${this.highPriorityThreshold}`,
    );
    if (this.webhookUrl)
      logger.info(
        `[NotificationController] Webhook trigger active: ${this.webhookUrl}`,
      );
  }

  /**
   * Handle a new job match
   * Decides whether to send immediate email or store for batch
   * @param {Object} job - Job object with score and details
   */
  async handleJobMatch(job) {
    const score = job.priority_score || job.match_score || job.score || 0;

    // Log the job match
    logger.info(
      `[NotificationController] Processing job: ${job.title} at ${job.company} (Score: ${score})`,
    );

    // Trigger Webhook for all matches (or filter by threshold)
    if (this.webhookUrl) {
      this.triggerWebhook(job, score).catch((err) => {
        logger.error(
          `[NotificationController] Webhook trigger failed asynchronously: ${err.message}`,
        );
      });
    }

    // If immediate mode AND job meets high priority threshold, send immediately
    if (this.immediateMode && score >= this.highPriorityThreshold) {
      logger.info(
        `[NotificationController] High priority job in immediate mode - sending email now`,
      );
      await this.sendImmediateEmail(job);
      await this.recordNotification(job, "immediate", "sent");
    }
    // Otherwise, store for batch processing
    else {
      logger.info(`[NotificationController] Storing job for batch digest`);
      await this.recordNotification(job, "batch", "pending");
    }
  }

  /**
   * Trigger n8n Webhook Asynchronously
   * Sends structured JSON payload to n8n
   * @param {Object} job - Job details
   * @param {Number} score - Priority score
   */
  async triggerWebhook(job, score) {
    if (!this.webhookUrl) return;

    const payload = {
      event_type: "JOB_MATCHED",
      timestamp: new Date().toISOString(),
      job: {
        id: job.id || job.job_id,
        title: job.title,
        company: job.company,
        location: job.location,
        link: job.link || job.url,
        score: score,
        description: job.description
          ? job.description.substring(0, 500) + "..."
          : "",
      },
    };

    try {
      // Non-blocking call using axios
      logger.info(
        `[NotificationController] Triggering n8n webhook for: ${job.title}`,
      );
      const response = await axios.post(this.webhookUrl, payload, {
        timeout: 5000,
      });
      logger.info(
        `[NotificationController] Webhook response received (Status: ${response.status})`,
      );
      return true;
    } catch (error) {
      logger.error(
        `[NotificationController] Webhook call failed: ${error.message}`,
      );
      // Fail gracefully: webhook failure should not block the main process
      return false;
    }
  }

  /**
   * Send immediate email for high-priority job
   * @param {Object} job - Job details
   */
  async sendImmediateEmail(job) {
    try {
      const result = await this.emailService.sendSingleJobAlert(job);
      logger.info(
        `[NotificationController] Immediate email sent successfully for: ${job.title}`,
      );
      return result;
    } catch (error) {
      logger.error(
        `[NotificationController] Failed to send immediate email: ${error.message}`,
      );
      throw error;
    }
  }

  /**
   * Send batch digest email for all pending notifications
   * Called by scheduled job every 6 hours
   */
  async sendBatchDigest() {
    try {
      logger.info("[NotificationController] Generating batch digest...");

      // Get all high priority jobs from last 6 hours
      const highPriorityJobs = await this.dbService.getHighPriorityJobs();

      if (!highPriorityJobs || highPriorityJobs.length === 0) {
        logger.info("[NotificationController] No jobs to include in digest");
        return { sent: false, reason: "no_jobs" };
      }

      logger.info(
        `[NotificationController] Found ${highPriorityJobs.length} jobs for digest`,
      );

      // Send digest email
      const result = await this.emailService.sendJobDigest({
        highPriority: highPriorityJobs,
        mediumPriority: [],
        total: highPriorityJobs.length,
      });

      // Mark notifications as sent
      for (const job of highPriorityJobs) {
        await this.updateNotificationStatus(job.id, "sent");
      }

      logger.info("[NotificationController] Batch digest sent successfully");
      return { sent: true, count: highPriorityJobs.length };
    } catch (error) {
      logger.error(
        `[NotificationController] Failed to send batch digest: ${error.message}`,
      );
      throw error;
    }
  }

  /**
   * Record notification in database
   * @param {Object} job - Job details
   * @param {String} type - 'immediate' or 'batch'
   * @param {String} status - 'pending' or 'sent'
   */
  async recordNotification(job, type, status) {
    const query = `
      INSERT INTO notifications (job_id, notification_type, status, sent_at)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
    `;

    const values = [
      job.id || job.job_id,
      type,
      status,
      status === "sent" ? new Date() : null,
    ];

    try {
      const client = await this.dbService.pool.connect();
      const result = await client.query(query, values);
      client.release();
      logger.info(
        `[NotificationController] Notification recorded: ${type} - ${status}`,
      );
      return result.rows[0];
    } catch (error) {
      logger.error(
        `[NotificationController] Failed to record notification: ${error.message}`,
      );
      // Don't throw - notification recording is not critical
    }
  }

  /**
   * Update notification status
   * @param {Number} jobId - Job ID
   * @param {String} status - New status
   */
  async updateNotificationStatus(jobId, status) {
    const query = `
      UPDATE notifications 
      SET status = $1, sent_at = $2
      WHERE job_id = $3 AND status = 'pending'
      RETURNING *;
    `;

    const values = [status, status === "sent" ? new Date() : null, jobId];

    try {
      const client = await this.dbService.pool.connect();
      const result = await client.query(query, values);
      client.release();
      return result.rows[0];
    } catch (error) {
      logger.error(
        `[NotificationController] Failed to update notification status: ${error.message}`,
      );
    }
  }

  /**
   * Get notification statistics
   */
  async getStats() {
    const query = `
      SELECT 
        notification_type,
        status,
        COUNT(*) as count,
        MAX(created_at) as last_created
      FROM notifications
      WHERE created_at > NOW() - INTERVAL '24 hours'
      GROUP BY notification_type, status
      ORDER BY notification_type, status;
    `;

    try {
      const client = await this.dbService.pool.connect();
      const result = await client.query(query);
      client.release();
      return result.rows;
    } catch (error) {
      logger.error(
        `[NotificationController] Failed to get stats: ${error.message}`,
      );
      return [];
    }
  }

  /**
   * Close database connection
   */
  async close() {
    await this.dbService.close();
  }
}

module.exports = NotificationController;
