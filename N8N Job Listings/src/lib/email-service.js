/**
 * Email Service - Gmail SMTP Implementation
 */

const nodemailer = require("nodemailer");

class EmailService {
  constructor() {
    this.transporter = null;
    this.smtpConfig = {
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    };
  }

  async initialize() {
    try {
      this.transporter = nodemailer.createTransport(this.smtpConfig);

      // Verify connection
      await this.transporter.verify();
      console.log("✅ Email service initialized successfully");
      return true;
    } catch (error) {
      console.error("❌ Failed to initialize email service:", error.message);
      throw error;
    }
  }

  async sendJobDigest(data) {
    const { highPriority, mediumPriority, total } = data;

    if (highPriority.length === 0 && mediumPriority.length === 0) {
      console.log("📭 No jobs to notify about");
      return;
    }

    const htmlContent = this.generateJobDigestHTML(data);
    const subject = `🎯 Job Alert: ${highPriority.length} High, ${mediumPriority.length} Medium Matches`;

    const mailOptions = {
      from: `"n8n Job Alerts" <${process.env.SMTP_USER}>`,
      to: process.env.SMTP_USER,
      subject: subject,
      html: htmlContent,
      text: this.generateJobDigestText(data),
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      console.log("✅ Job digest email sent:", result.messageId);
      return result;
    } catch (error) {
      console.error("❌ Failed to send job digest email:", error.message);
      throw error;
    }
  }

  async sendHighPriorityAlert(job) {
    const subject = `🚨 HIGH PRIORITY: ${job.title} at ${job.company}`;

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #ff4d4d; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
          <h1 style="margin: 0;">🚨 HIGH PRIORITY JOB MATCH</h1>
          <p style="font-size: 18px; margin: 10px 0;">Score: ${(job.score * 100).toFixed(0)}%</p>
        </div>
        
        <div style="background: #f9f9f9; padding: 20px; border: 1px solid #ddd;">
          <h2 style="color: #333; margin-top: 0;">${job.title}</h2>
          <h3 style="color: #666; margin-top: 0;">${job.company} - ${job.location}</h3>
          
          <div style="background: #e8f5e8; padding: 15px; margin: 15px 0; border-left: 4px solid #28a745;">
            <h4 style="color: #155724; margin-top: 0;">Why This Job Matches:</h4>
            <ul style="color: #155724;">
              <li>Role Function: ${(job.breakdown?.role_function * 100 || 0).toFixed(0)}%</li>
              <li>Skill Match: ${(job.breakdown?.skill_overlap * 100 || 0).toFixed(0)}%</li>
              <li>Experience Fit: ${(job.breakdown?.experience_fit * 100 || 0).toFixed(0)}%</li>
              <li>Location Preference: ${(job.breakdown?.location * 100 || 0).toFixed(0)}%</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin-top: 20px;">
            <a href="${job.url}" 
               style="background: #007bff; color: white; padding: 12px 24px; text-decoration: none; 
                      border-radius: 6px; display: inline-block; font-weight: bold;">
               View Job & Apply Now
            </a>
          </div>
          
          <p style="color: #666; font-size: 12px; margin-top: 20px; text-align: center;">
            Posted: ${new Date(job.posted_date).toLocaleDateString()} • Source: ${job.source.toUpperCase()}
          </p>
        </div>
      </div>
    `;

    const mailOptions = {
      from: `"n8n Job Alerts" <${process.env.SMTP_USER}>`,
      to: process.env.SMTP_USER,
      subject: subject,
      html: htmlContent,
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      console.log("✅ High priority alert sent:", result.messageId);
      return result;
    } catch (error) {
      console.error("❌ Failed to send high priority alert:", error.message);
      throw error;
    }
  }

  async sendSingleJobAlert(job) {
    const score = job.priority_score || job.score || 0;
    const subject = `🎯 Job Match: ${job.title} at ${job.company}`;

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: ${score >= 0.8 ? "#ff4d4d" : "#28a745"}; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
          <h1 style="margin: 0;">
            ${score >= 0.8 ? "🚨 HIGH PRIORITY" : "🎯 JOB MATCH"}
          </h1>
          <p style="font-size: 18px; margin: 10px 0;">Score: ${(score * 100).toFixed(0)}%</p>
        </div>
        
        <div style="background: #f9f9f9; padding: 20px; border: 1px solid #ddd;">
          <h2 style="color: #333; margin-top: 0;">${job.title}</h2>
          <h3 style="color: #666; margin-top: 0;">${job.company} • ${job.location}</h3>
          
          ${
            job.matched_skills
              ? `
            <div style="background: #e3f2fd; padding: 15px; margin: 15px 0; border-left: 4px solid #2196f3;">
              <h4 style="color: #1565c0; margin-top: 0;">Matched Skills:</h4>
              <p style="color: #1565c0; margin: 5px 0;">${Array.isArray(job.matched_skills) ? job.matched_skills.join(", ") : job.matched_skills}</p>
            </div>
          `
              : ""
          }
          
          ${
            job.description
              ? `
            <div style="margin: 15px 0;">
              <h4 style="color: #333;">Description:</h4>
              <p style="color: #444; line-height: 1.4;">${job.description.substring(0, 300)}${job.description.length > 300 ? "..." : ""}</p>
            </div>
          `
              : ""
          }
          
          <div style="text-align: center; margin-top: 20px;">
            <a href="${job.url}" 
               style="background: #007bff; color: white; padding: 12px 24px; text-decoration: none; 
                      border-radius: 6px; display: inline-block; font-weight: bold;">
               View Job & Apply Now
            </a>
          </div>
          
          <p style="color: #666; font-size: 12px; margin-top: 20px; text-align: center;">
            ${job.posted_date ? `Posted: ${new Date(job.posted_date).toLocaleDateString()} • ` : ""}
            Source: ${(job.source || "RSS").toUpperCase()}
            ${score >= 0.8 ? " • ⚡ Immediate Alert" : ""}
          </p>
        </div>
      </div>
    `;

    const mailOptions = {
      from: `"n8n Job Alerts" <${process.env.SMTP_USER}>`,
      to: process.env.SMTP_USER,
      subject: subject,
      html: htmlContent,
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      console.log(`✅ Single job alert sent: ${job.title} at ${job.company}`);
      return result;
    } catch (error) {
      console.error(`❌ Failed to send single job alert:`, error.message);
      throw error;
    }
  }

  generateJobDigestHTML(data) {
    const { highPriority, mediumPriority, total } = data;
    const date = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    let html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #007bff; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
          <h1 style="margin: 0; font-size: 24px;">🎯 Daily Job Digest</h1>
          <p style="font-size: 16px; margin: 10px 0 0 0;">${date}</p>
          <p style="font-size: 18px; margin: 10px 0;">Found ${total} New Opportunities</p>
        </div>
        
        <div style="background: #f9f9f9; padding: 20px; border: 1px solid #ddd;">
    `;

    // High Priority Jobs
    if (highPriority.length > 0) {
      html += `
        <div style="margin-bottom: 20px;">
          <h2 style="color: #28a745; border-bottom: 2px solid #28a745; padding-bottom: 10px;">
            🚨 High Priority Matches (${highPriority.length})
          </h2>
      `;

      highPriority.forEach((job) => {
        html += this.generateJobHTML(job, "high");
      });

      html += "</div>";
    }

    // Medium Priority Jobs
    if (mediumPriority.length > 0) {
      html += `
        <div>
          <h2 style="color: #ffc107; border-bottom: 2px solid #ffc107; padding-bottom: 10px;">
            💡 Good Matches (${mediumPriority.length})
          </h2>
      `;

      mediumPriority.forEach((job) => {
        html += this.generateJobHTML(job, "medium");
      });

      html += "</div>";
    }

    html += `
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd;">
            <p style="color: #666; font-size: 12px;">
              Want to review all jobs? Open your n8n dashboard to browse all matches.
            </p>
          </div>
        </div>
      </div>
    `;

    return html;
  }

  generateJobHTML(job, priority) {
    const scoreColor = priority === "high" ? "#28a745" : "#ffc107";
    const priorityText = priority === "high" ? "HIGH PRIORITY" : "GOOD MATCH";

    return `
      <div style="background: white; margin: 15px 0; padding: 15px; border: 1px solid #ddd; border-radius: 6px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <h3 style="color: #333; margin: 0;">${job.title}</h3>
          <span style="background: ${scoreColor}; color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold;">
            ${priorityText}
          </span>
        </div>
        
        <p style="color: #666; margin: 5px 0;">
          <strong>${job.company}</strong> • ${job.location} • ${(job.score * 100).toFixed(0)}% Match
        </p>
        
        <p style="color: #444; font-size: 14px; line-height: 1.4; margin: 10px 0;">
          ${job.description ? job.description.substring(0, 150) + "..." : "No description available"}
        </p>
        
        <a href="${job.url}" 
           style="background: #007bff; color: white; padding: 8px 16px; text-decoration: none; 
                  border-radius: 4px; display: inline-block; font-size: 12px;">
           View Job
        </a>
      </div>
    `;
  }

  generateJobDigestText(data) {
    const { highPriority, mediumPriority, total } = data;
    const date = new Date().toLocaleDateString();

    let text = `🎯 Daily Job Digest - ${date}\n\n`;
    text += `Found ${total} New Opportunities\n\n`;

    if (highPriority.length > 0) {
      text += `🚨 High Priority Matches (${highPriority.length}):\n`;
      highPriority.forEach((job) => {
        text += `\n• ${job.title} at ${job.company} - ${(job.score * 100).toFixed(0)}%\n`;
        text += `  ${job.url}\n`;
      });
      text += "\n";
    }

    if (mediumPriority.length > 0) {
      text += `💡 Good Matches (${mediumPriority.length}):\n`;
      mediumPriority.forEach((job) => {
        text += `\n• ${job.title} at ${job.company} - ${(job.score * 100).toFixed(0)}%\n`;
        text += `  ${job.url}\n`;
      });
    }

    text += `\n---\n`;
    text += `Review all jobs in your n8n dashboard`;

    return text;
  }
}

module.exports = EmailService;
