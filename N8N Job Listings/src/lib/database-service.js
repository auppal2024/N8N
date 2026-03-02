/**
 * PostgreSQL Database Service - Fixed Version
 */

const { Pool } = require("pg");
const dbConfig = require("../config/database");

class DatabaseService {
  constructor() {
    this.pool = null;
    this.environment = process.env.NODE_ENV || "development";
  }

  async connect() {
    try {
      const config = dbConfig[this.environment];
      this.pool = new Pool(config);

      // Test connection
      const client = await this.pool.connect();
      const result = await client.query("SELECT NOW()");
      client.release();

      console.log("✅ Database connection successful");
      return true;
    } catch (error) {
      console.error("❌ Database connection failed:", error.message);
      throw error;
    }
  }

  async storeJobs(jobs) {
    if (!jobs || jobs.length === 0) return [];

    const client = await this.pool.connect();

    try {
      const results = [];

      for (const job of jobs) {
        // Check if job already exists
        const existingCheck = await client.query(
          "SELECT id FROM job_listings WHERE external_id = $1 AND source = $2",
          [job.external_id, job.source],
        );

        if (existingCheck.rows.length > 0) {
          console.log(`⚠️ Job already exists: ${job.title}`);
          continue;
        }

        // Insert new job
        const insertQuery = `
          INSERT INTO job_listings (
            external_id, source, title, company, location, country, 
            description, url, posted_date, salary_range, 
            skills, priority_score, experience_range, role_type,
            remote_option, company_size, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $18)
          RETURNING id
        `;

        const values = [
          job.external_id, // 1
          job.source, // 2
          job.title, // 3
          job.company, // 4
          job.location, // 5
          job.country, // 6
          job.description, // 7
          job.url, // 8
          job.posted_date, // 9
          job.salary_range, // 10
          JSON.stringify(job.skills || []), // 11
          job.score, // 12
          job.experience_range, // 13
          job.role_type, // 14
          job.remote_option || false, // 15
          job.company_size, // 16
          new Date(), // 17 (created_at)
          new Date(), // 18 (updated_at) - Need to remove this
        ];

        // Remove the last value to match 17 placeholders
        // values.pop();

        const result = await client.query(insertQuery, values);

        // Create match record
        if (result.rows[0]) {
          await this.createJobMatch(result.rows[0].id, job);
        }

        results.push(result.rows[0]);
        console.log(`✅ Stored job: ${job.title}`);
      }

      console.log(`📊 Stored ${results.length} new jobs in database`);
      return results;
    } catch (error) {
      console.error("❌ Failed to store jobs:", error.message);
      throw error;
    } finally {
      client.release();
    }
  }

  async createJobMatch(jobId, job) {
    const client = await this.pool.connect();

    try {
      const insertQuery = `
        INSERT INTO job_matches (
          job_listing_id, match_score, breakdown, matched_skills, 
          matched_keywords, match_reasoning, matched_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
        RETURNING id
      `;

      const values = [
        jobId,
        job.score,
        JSON.stringify(job.breakdown || {}),
        job.matchedSkills || [],
        job.matchedKeywords || [],
        job.reasoning || "Automated scoring system",
      ];

      const result = await client.query(insertQuery, values);
      console.log(`✅ Created match record for job ID: ${jobId}`);

      return result.rows[0];
    } catch (error) {
      console.error("❌ Failed to create job match:", error.message);
      throw error;
    } finally {
      client.release();
    }
  }

  async getHighPriorityJobs() {
    const client = await this.pool.connect();

    try {
      const query = `
        SELECT 
          jl.*,
          jm.match_score,
          jm.breakdown,
          jm.matched_skills,
          jm.match_reasoning,
          jm.matched_at
        FROM job_listings jl
        JOIN job_matches jm ON jl.id = jm.job_listing_id
        WHERE jl.processed = FALSE 
          AND jm.match_score >= 0.8
        ORDER BY jm.match_score DESC
        LIMIT 10
      `;

      const result = await client.query(query);
      return result.rows;
    } catch (error) {
      console.error("❌ Failed to get high priority jobs:", error.message);
      throw error;
    } finally {
      client.release();
    }
  }

  async getDailyDigestStats() {
    const client = await this.pool.connect();

    try {
      const query = `
        SELECT 
          COUNT(*) as total_jobs,
          COUNT(CASE WHEN jm.match_score >= 0.8 THEN 1 END) as high_priority,
          COUNT(CASE WHEN jm.match_score >= 0.6 AND jm.match_score < 0.8 THEN 1 END) as medium_priority,
          COUNT(CASE WHEN jl.country = 'India' THEN 1 END) as india_jobs,
          COUNT(CASE WHEN jl.country = 'Ireland' THEN 1 END) as ireland_jobs
        FROM job_listings jl
        LEFT JOIN job_matches jm ON jl.id = jm.job_listing_id
        WHERE jl.created_at >= CURRENT_DATE
      `;

      const result = await client.query(query);
      return result.rows[0] || {};
    } catch (error) {
      console.error("❌ Failed to get digest stats:", error.message);
      throw error;
    } finally {
      client.release();
    }
  }

  async close() {
    if (this.pool) {
      await this.pool.end();
      console.log("✅ Database connection closed");
    }
  }
}

module.exports = DatabaseService;
