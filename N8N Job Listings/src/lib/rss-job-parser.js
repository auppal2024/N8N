/**
 * RSS Job Parser and Data Transformation Utilities
 * Handles parsing of RSS feeds from various job sources
 * Transforms data to match database schema
 */

const { parseString } = require('xml2js');
const axios = require('axios');

class RSSJobParser {
  constructor() {
    // Location patterns for detection
    this.locationPatterns = {
      india: /\b(india|bengaluru|bangalore|hyderabad|mumbai|delhi|pune|chennai|gurgaon|noida)\b/gi,
      ireland: /\b(ireland|dublin|cork|galway|limerick|waterford)\b/gi,
      remote: /\b(remote|wfh|work from home|work-from-home|anywhere)\b/gi
    };

    // Target keywords for AI/automation roles
    this.targetKeywords = [
      'ai', 'artificial intelligence', 'machine learning', 'ml', 'deep learning',
      'automation', 'automate', 'low-code', 'no-code', 'vibe coder',
      'technical solutions', 'solutions engineer', 'solutions architect',
      'workflow automation', 'rpa', 'business process automation',
      'integration', 'api integration', 'data integration'
    ];

    // Target skills for matching
    this.targetSkills = [
      'javascript', 'python', 'nodejs', 'n8n', 'zapier', 'make', 'integromat',
      'api', 'rest api', 'graphql', 'webhook', 'integration',
      'automation', 'workflow', 'rpa', 'ui path', 'automation anywhere',
      'ai', 'ml', 'machine learning', 'tensorflow', 'pytorch',
      'cloud', 'aws', 'azure', 'gcp', 'serverless',
      'low-code', 'no-code', 'power automate', 'power apps', 'outsystems',
      'database', 'sql', 'nosql', 'mongodb', 'postgresql',
      'devops', 'cicd', 'docker', 'kubernetes', 'jenkins'
    ];

    // Experience level patterns
    this.experiencePatterns = {
      student: /\b(student|master|graduate|internship|entry level|junior|0-1|0-2)\b/gi,
      mid: /\b(2-3|3-5|mid level|associate)\b/gi,
      senior: /\b(5\+|senior|lead|principal|staff)\b/gi
    };
  }

  /**
   * Parse RSS feed from URL
   */
  async parseRSSFeed(url, sourceId) {
    try {
      console.log(`📡 Parsing RSS feed: ${sourceId}`);
      
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; JobBot/1.0)'
        },
        timeout: 10000
      });

      const jobs = await this.parseRSSXML(response.data, sourceId);
      console.log(`✅ Parsed ${jobs.length} jobs from ${sourceId}`);
      
      return jobs;

    } catch (error) {
      console.error(`❌ Failed to parse RSS feed ${sourceId}:`, error.message);
      return [];
    }
  }

  /**
   * Parse RSS XML content
   */
  async parseRSSXML(xmlContent, sourceId) {
    return new Promise((resolve, reject) => {
      parseString(xmlContent, (err, result) => {
        if (err) {
          reject(err);
          return;
        }

        try {
          const items = result.rss?.channel?.[0]?.item || [];
          const jobs = items.map(item => this.transformRSSItem(item, sourceId));
          resolve(jobs);
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  /**
   * Transform RSS item to job object
   */
  transformRSSItem(item, sourceId) {
    const title = this.extractText(item.title?.[0]);
    const description = this.extractText(item.description?.[0]);
    const link = this.extractText(item.link?.[0]);
    const pubDate = this.extractText(item.pubDate?.[0]);
    const guid = this.extractText(item.guid?.[0]);

    // Extract company name from title or description
    const company = this.extractCompany(title, description);
    
    // Extract location information
    const locationInfo = this.extractLocation(title, description);
    
    // Extract salary information
    const salary = this.extractSalary(description);
    
    // Detect skills
    const skills = this.extractSkills(title, description);
    
    // Detect experience level
    const experience = this.detectExperience(description);

    return {
      external_id: `${sourceId}_${this.generateHash(guid || title + link)}`,
      source: sourceId,
      title: this.cleanText(title),
      company: company,
      location: locationInfo.location,
      country: locationInfo.country,
      description: this.cleanDescription(description),
      url: link,
      posted_date: this.parseDate(pubDate),
      salary_range: salary,
      skills: skills,
      experience_range: experience.level,
      role_type: this.detectRoleType(description),
      remote_option: locationInfo.isRemote,
      company_size: this.estimateCompanySize(description),
      guid: guid,
      pubDate: pubDate
    };
  }

  /**
   * Extract company name from title or description
   */
  extractCompany(title, description) {
    // Common patterns: "Senior Engineer at Company", "Company: Job Title"
    const patterns = [
      /\bat\s+([^:,\n|-]+?)(?:\s*-\s*|\s*$|\s*\|)/i,
      /^([^:,\n|-]+):/i,
      /\|\s*([^:,\n|-]+)\s*\|/i
    ];

    for (const pattern of patterns) {
      const match = title.match(pattern);
      if (match) {
        const company = match[1].trim();
        if (company.length > 2 && !this.isJobTitle(company)) {
          return company;
        }
      }
    }

    // Try to extract from description
    const descPatterns = [
      /\b(at|with|for)\s+([A-Z][a-zA-Z\s&]{2,30})\b/i,
      /\b(company|organization):\s*([A-Z][a-zA-Z\s&]{2,30})\b/i
    ];

    const fullText = title + ' ' + description;
    for (const pattern of descPatterns) {
      const match = fullText.match(pattern);
      if (match && !this.isJobTitle(match[2])) {
        return match[2].trim();
      }
    }

    return 'Unknown Company';
  }

  /**
   * Extract location information
   */
  extractLocation(title, description) {
    const text = (title + ' ' + description).toLowerCase();
    
    let location = 'Not specified';
    let country = 'Unknown';
    let isRemote = false;

    // Check for remote first
    if (this.locationPatterns.remote.test(text)) {
      location = 'Remote';
      country = 'Remote';
      isRemote = true;
    }

    // Check for specific countries
    if (this.locationPatterns.ireland.test(text)) {
      location = 'Ireland';
      country = 'Ireland';
    } else if (this.locationPatterns.india.test(text)) {
      location = 'India';
      country = 'India';
    }

    // Extract specific city if available
    const cities = {
      dublin: 'Dublin, Ireland',
      cork: 'Cork, Ireland',
      bangalore: 'Bangalore, India',
      bengaluru: 'Bengaluru, India',
      hyderabad: 'Hyderabad, India',
      mumbai: 'Mumbai, India',
      delhi: 'Delhi, India',
      pune: 'Pune, India'
    };

    for (const [city, fullLocation] of Object.entries(cities)) {
      if (text.includes(city)) {
        location = fullLocation;
        if (!isRemote) {
          country = fullLocation.includes('India') ? 'India' : 'Ireland';
        }
        break;
      }
    }

    return { location, country, isRemote };
  }

  /**
   * Extract salary information
   */
  extractSalary(description) {
    const salaryPatterns = [
      /\$(\d{1,3}(,\d{3})*\s*-\s*\d{1,3}(,\d{3})*)/i,
      /(\d{1,3}(,\d{3})*\s*-\s*\d{1,3}(,\d{3})*)\s*(usd|dollars?)/i,
      /salary:\s*([^\n]+)/i,
      /compensation:\s*([^\n]+)/i,
      /range:\s*([^\n]+)/i
    ];

    for (const pattern of salaryPatterns) {
      const match = description.match(pattern);
      if (match) {
        return match[1] || match[0];
      }
    }

    return 'Not specified';
  }

  /**
   * Extract skills from text
   */
  extractSkills(title, description) {
    const text = (title + ' ' + description).toLowerCase();
    const foundSkills = new Set();

    this.targetSkills.forEach(skill => {
      if (text.includes(skill.toLowerCase())) {
        foundSkills.add(skill);
      }
    });

    // Extract additional skills from common formats
    const skillSectionPatterns = [
      /skills?:(.+?)(?:\n|$)/i,
      /requirements?:(.+?)(?:\n|$)/i,
      /technologies?:(.+?)(?:\n|$)/i
    ];

    for (const pattern of skillSectionPatterns) {
      const match = description.match(pattern);
      if (match) {
        const skillsText = match[1].toLowerCase();
        this.targetSkills.forEach(skill => {
          if (skillsText.includes(skill.toLowerCase())) {
            foundSkills.add(skill);
          }
        });
      }
    }

    return Array.from(foundSkills);
  }

  /**
   * Detect experience level
   */
  detectExperience(description) {
    const text = description.toLowerCase();

    if (this.experiencePatterns.student.test(text)) {
      return { level: 'Student', years: '0-1' };
    }

    if (this.experiencePatterns.mid.test(text)) {
      return { level: 'Mid Level', years: '2-5' };
    }

    if (this.experiencePatterns.senior.test(text)) {
      return { level: 'Senior', years: '5+' };
    }

    // Default to mid-level for professional roles
    return { level: 'Mid Level', years: '2-3' };
  }

  /**
   * Detect role type
   */
  detectRoleType(description) {
    const text = description.toLowerCase();

    if (text.includes('contract') || text.includes('freelance')) {
      return 'contract';
    }

    if (text.includes('part-time') || text.includes('part time')) {
      return 'part_time';
    }

    if (text.includes('internship') || text.includes('intern')) {
      return 'internship';
    }

    return 'full_time';
  }

  /**
   * Estimate company size
   */
  estimateCompanySize(description) {
    const text = description.toLowerCase();

    if (text.includes('startup') || text.includes('early stage')) {
      return '1-50';
    }

    if (text.includes('enterprise') || text.includes('fortune 500')) {
      return '10000+';
    }

    if (text.includes('mid-size') || text.includes('mid size')) {
      return '1000-10000';
    }

    return 'Unknown';
  }

  /**
   * Check if a text is likely a job title (not a company name)
   */
  isJobTitle(text) {
    const jobTitleWords = [
      'engineer', 'developer', 'manager', 'director', 'analyst', 'consultant',
      'architect', 'specialist', 'coordinator', 'administrator', 'designer',
      'technician', 'lead', 'senior', 'junior', 'associate', 'intern',
      'solutions', 'technical', 'software', 'data', 'product', 'project'
    ];

    const lowerText = text.toLowerCase();
    return jobTitleWords.some(word => lowerText.includes(word));
  }

  /**
   * Clean and normalize text
   */
  cleanText(text) {
    if (!text) return '';
    
    return text
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/&[^;]+;/g, ' ') // Replace HTML entities
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  /**
   * Clean description (remove excessive HTML)
   */
  cleanDescription(description) {
    if (!description) return '';
    
    let cleaned = this.cleanText(description);
    
    // Limit description length for database storage
    if (cleaned.length > 2000) {
      cleaned = cleaned.substring(0, 1997) + '...';
    }
    
    return cleaned;
  }

  /**
   * Parse date from RSS
   */
  parseDate(dateString) {
    if (!dateString) return new Date().toISOString();
    
    try {
      const date = new Date(dateString);
      return date.toISOString();
    } catch (error) {
      return new Date().toISOString();
    }
  }

  /**
   * Generate short hash for ID
   */
  generateHash(text) {
    if (!text) return Math.random().toString(36).substring(2, 8);
    
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return Math.abs(hash).toString(36).substring(0, 8);
  }

  /**
   * Extract text from RSS item field
   */
  extractText(field) {
    if (!field) return '';
    
    if (typeof field === 'string') {
      return field;
    }
    
    if (field._) {
      return field._;
    }
    
    if (Array.isArray(field) && field.length > 0) {
      return this.extractText(field[0]);
    }
    
    return '';
  }

  /**
   * Test all RSS sources
   */
  async testAllSources() {
    const sources = [
      { name: 'GitHub Jobs', url: 'https://jobs.github.com/rss', id: 'rss_github' },
      { name: 'Stack Overflow Jobs', url: 'https://stackoverflow.com/jobs/feed', id: 'rss_stackoverflow' },
      { name: 'RemoteOK', url: 'https://remoteok.io/remote-jobs.rss', id: 'rss_remoteok' },
      { name: 'We Work Remotely', url: 'https://weworkremotely.com/remote-jobs.rss', id: 'rss_wwr' }
    ];

    console.log('🧪 Testing RSS job sources...');
    
    const results = [];
    
    for (const source of sources) {
      try {
        const jobs = await this.parseRSSFeed(source.url, source.id);
        results.push({
          source: source.name,
          id: source.id,
          success: true,
          jobsFound: jobs.length,
          sampleJob: jobs[0] || null
        });
        console.log(`✅ ${source.name}: ${jobs.length} jobs found`);
      } catch (error) {
        results.push({
          source: source.name,
          id: source.id,
          success: false,
          error: error.message
        });
        console.log(`❌ ${source.name}: ${error.message}`);
      }
    }
    
    return results;
  }
}

module.exports = RSSJobParser;