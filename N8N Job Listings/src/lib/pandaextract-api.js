/**
 * PandaExtract PRO API Integration
 * Professional web scraping service with LinkedIn optimization
 */

require('dotenv').config();
const axios = require('axios');

class PandaExtractAPI {
  constructor() {
    this.apiKey = process.env.PANDAEXTRACT_LICENSE_KEY;
    this.baseUrl = process.env.PANDAEXTRACT_API_URL || 'https://api.pandaextract.com/v1';
    
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'X-API-KEY': this.apiKey,
      },
    });
    
    // Add error handling interceptor
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        console.error('PandaExtract API Error:', error.response?.data || error.message);
        return Promise.reject(error);
      }
    );
  }

  async verifyLicense() {
    try {
      const response = await this.client.get('/license/status');
      
      if (response.data.valid) {
        console.log('✅ PandaExtract PRO license valid');
        console.log(`📊 Remaining credits: ${response.data.credits || 'Unknown'}`);
        return {
          valid: true,
          credits: response.data.credits,
          features: response.data.features || []
        };
      }
      
      throw new Error('Invalid PandaExtract license key');
      
    } catch (error) {
      console.error('❌ Failed to verify PandaExtract license:', error.message);
      throw error;
    }
  }

  async setupLinkedInScraper(config = {}) {
    try {
      const scraperConfig = {
        platform: 'linkedin',
        authentication: {
          type: 'premium',
          email: config.email || process.env.LINKEDIN_EMAIL,
          password: config.password || process.env.LINKEDIN_PASSWORD
        },
        search: {
          keywords: config.keywords || [
            'Technical Solutions Engineer',
            'Data Analyst', 
            'Platform Support',
            'Cloud Support',
            'Implementation Engineer'
          ],
          locations: config.locations || ['India', 'Ireland'],
          experience_levels: config.experience_levels || ['Entry', 'Associate'],
          max_results: config.max_results || 50,
          posted_within_hours: config.posted_within_hours || 24
        },
        extraction: {
          fields: [
            'title', 'company', 'location', 'description',
            'requirements', 'skills', 'experience', 'salary',
            'posted_date', 'url', 'job_id', 'company_size'
          ],
          remove_duplicates: true,
          structured_data: true
        },
        anti_detection: {
          random_delays: true,
          browser_rotation: true,
          natural_patterns: true,
          premium_simulation: true
        }
      };

      const response = await this.client.post('/scraper/setup', scraperConfig);
      
      console.log('✅ LinkedIn scraper setup successful');
      console.log(`🆔 Scraper ID: ${response.data.scraper_id}`);
      
      return {
        scraperId: response.data.scraper_id,
        status: 'ready',
        estimatedTime: response.data.estimated_time,
        estimatedCredits: response.data.estimated_credits
      };
      
    } catch (error) {
      console.error('❌ Failed to setup LinkedIn scraper:', error.message);
      throw error;
    }
  }

  async runScraper(scraperId, options = {}) {
    try {
      const runConfig = {
        scraper_id: scraperId,
        options: {
          headless: options.headless !== false,
          timeout: options.timeout || 30000,
          retry_limit: options.retry_limit || 3,
          wait_time: options.wait_time || 2000
        }
      };

      const response = await this.client.post('/scraper/run', runConfig);
      
      console.log('✅ Scraper execution started');
      console.log(`⏰ Estimated completion: ${response.data.estimated_completion_time}`);
      
      return {
        runId: response.data.run_id,
        status: 'running',
        estimatedCompletion: response.data.estimated_completion_time,
        creditsUsed: response.data.credits_used
      };
      
    } catch (error) {
      console.error('❌ Failed to run scraper:', error.message);
      throw error;
    }
  }

  async getResults(runId) {
    try {
      let attempts = 0;
      const maxAttempts = 30; // Poll for up to 5 minutes
      
      while (attempts < maxAttempts) {
        const response = await this.client.get(`/scraper/results/${runId}`);
        
        if (response.data.status === 'completed') {
          console.log('✅ Scraper completed successfully');
          console.log(`📊 Jobs extracted: ${response.data.results?.length || 0}`);
          
          return {
            status: 'completed',
            results: this.transformPandaExtractResults(response.data.results),
            metadata: response.data.metadata,
            creditsUsed: response.data.credits_used,
            runTime: response.data.run_time
          };
        }
        
        if (response.data.status === 'failed') {
          console.error('❌ Scraper failed:', response.data.error);
          throw new Error(`Scraper failed: ${response.data.error}`);
        }
        
        if (response.data.status === 'running') {
          console.log(`⏳ Scraper still running... (attempt ${attempts + 1}/${maxAttempts})`);
          await this.delay(10000); // Wait 10 seconds
          attempts++;
        }
      }
      
      throw new Error('Scraper did not complete within expected time');
      
    } catch (error) {
      console.error('❌ Failed to get scraper results:', error.message);
      throw error;
    }
  }

  transformPandaExtractResults(pandaResults) {
    if (!pandaResults || pandaResults.length === 0) return [];
    
    return pandaResults.map(result => ({
      external_id: `panda_${result.job_id || result.url}`,
      source: 'pandaextract_linkedin',
      title: result.title || '',
      company: result.company || '',
      location: result.location || '',
      country: this.extractCountry(result.location || ''),
      description: result.description || '',
      url: result.url || '',
      posted_date: result.posted_date ? new Date(result.posted_date) : new Date(),
      salary_range: this.formatSalary(result.salary),
      min_salary: result.salary?.min || null,
      max_salary: result.salary?.max || null,
      currency: result.salary?.currency || 'USD',
      experience_range: result.experience || 'Not specified',
      min_experience: this.parseExperience(result.experience),
      max_experience: this.parseExperience(result.experience) ? this.parseExperience(result.experience) + 2 : null,
      skills: this.normalizeSkills(result.requirements, result.skills),
      role_type: this.determineRoleType(result.title),
      remote_option: result.remote_option || false,
      company_size: result.company_size || '',
      raw_data: result
    }));
  }

  extractCountry(location) {
    const locationLower = location.toLowerCase();
    
    if (locationLower.includes('india') || locationLower.includes('mumbai') || locationLower.includes('bangalore')) {
      return 'India';
    }
    if (locationLower.includes('ireland') || locationLower.includes('dublin') || locationLower.includes('cork')) {
      return 'Ireland';
    }
    
    return 'Other';
  }

  formatSalary(salary) {
    if (!salary || !salary.amount) return '';
    
    const { amount, min, max, currency = 'USD' } = salary;
    
    if (amount) {
      return `$${amount.toLocaleString()}${salary.type === 'YEARLY' ? '/year' : '/hr'}`;
    }
    
    if (min && max) {
      return `$${min.toLocaleString()} - $${max.toLocaleString()} ${currency}`;
    }
    
    return '';
  }

  parseExperience(experience) {
    if (!experience) return null;
    
    const match = experience.match(/(\d+)/);
    return match ? parseInt(match[1]) : null;
  }

  normalizeSkills(requirements, skills) {
    const allSkills = [];
    
    if (Array.isArray(requirements)) {
      allSkills.push(...requirements.map(req => req.toLowerCase()));
    }
    
    if (Array.isArray(skills)) {
      allSkills.push(...skills.map(skill => skill.toLowerCase()));
    }
    
    // Remove duplicates and filter for your skill set
    const yourSkills = [
      'sql', 'postgresql', 'databases', 'dashboards', 'reporting',
      'apis', 'integrations', 'automation', 'workflows', 'cloud',
      'python', 'scripting', 'analytics', 'data', 'operations',
      'solutions', 'support', 'technical', 'implementation'
    ];
    
    const matchedSkills = allSkills.filter(skill => 
      yourSkills.some(yourSkill => skill.includes(yourSkill))
    );
    
    return [...new Set(matchedSkills)]; // Remove duplicates
  }

  determineRoleType(title) {
    const titleLower = title.toLowerCase();
    
    if (titleLower.includes('solutions engineer') || titleLower.includes('technical solutions')) {
      return 'solutions_engineer';
    }
    if (titleLower.includes('data analyst') || titleLower.includes('analytics')) {
      return 'data_analyst';
    }
    if (titleLower.includes('support engineer') || titleLower.includes('technical support')) {
      return 'support_engineer';
    }
    if (titleLower.includes('platform') || titleLower.includes('implementation')) {
      return 'implementation_engineer';
    }
    
    return 'technical_role';
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async getJobs(config = {}) {
    try {
      console.log('🚀 Starting PandaExtract LinkedIn job scraping...');
      
      // Step 1: Verify license
      const licenseStatus = await this.verifyLicense();
      if (!licenseStatus.valid) {
        throw new Error('Invalid PandaExtract license');
      }
      
      // Step 2: Setup scraper
      const scraperConfig = await this.setupLinkedInScraper(config);
      
      // Step 3: Run scraper
      const runResult = await this.runScraper(scraperConfig.scraperId);
      
      // Step 4: Get results
      const results = await this.getResults(runResult.runId);
      
      console.log(`✅ PandaExtract completed! Found ${results.results.length} jobs`);
      console.log(`💳 Credits used: ${results.creditsUsed}`);
      console.log(`⏰ Run time: ${results.runTime}ms`);
      
      return results.results;
      
    } catch (error) {
      console.error('❌ PandaExtract job scraping failed:', error.message);
      throw error;
    }
  }

  async getRemainingCredits() {
    try {
      const response = await this.client.get('/credits');
      return {
        remaining: response.data.credits || 0,
        reset_date: response.data.reset_date,
        usage_this_period: response.data.usage_this_period || 0
      };
    } catch (error) {
      console.error('❌ Failed to get credits info:', error.message);
      throw error;
    }
  }
}

module.exports = PandaExtractAPI;