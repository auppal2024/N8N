/**
 * LinkedIn API Service
 */

const axios = require('axios');

class LinkedInAPI {
  constructor() {
    this.baseUrl = 'https://api.linkedin.com/v2';
    this.accessToken = process.env.LINKEDIN_ACCESS_TOKEN;
    this.rateLimits = {
      callsThisHour: 0,
      lastCallAt: null,
      hourlyLimit: 100
    };
    
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.accessToken}`
      },
    });
    
    // Add response interceptor for rate limiting
    this.client.interceptors.response.use(
      (response) => {
        this.updateRateLimits(response.headers);
        return response;
      },
      (error) => {
        console.error('LinkedIn API Error:', error.response?.data || error.message);
        return Promise.reject(error);
      }
    );
  }

  updateRateLimits(headers) {
    const remaining = headers['x-ratelimit-remaining'];
    const reset = headers['x-ratelimit-reset'];
    
    if (remaining !== undefined) {
      this.rateLimits.callsThisHour = parseInt(remaining);
    }
    
    if (reset) {
      const resetTime = new Date(parseInt(reset) * 1000);
      this.rateLimits.lastCallAt = resetTime;
    }
  }

  async checkRateLimit() {
    const now = new Date();
    
    if (this.rateLimits.callsThisHour >= this.rateLimits.hourlyLimit) {
      const waitTime = 60 * 60 * 1000; // 1 hour
      console.log(`⏰ Rate limit reached, waiting ${waitTime/1000} seconds`);
      await this.delay(waitTime);
    }
    
    this.rateLimits.callsThisHour++;
  }

  async fetchJobs(options = {}) {
    const defaultOptions = {
      keywords: ['Technical Solutions Engineer', 'Data Analyst', 'Platform Support'],
      locations: ['India', 'Ireland'],
      experienceLevel: ['Entry', 'Associate'],
      limit: 50,
      postedSince: 24 // Last 24 hours
    };
    
    const params = { ...defaultOptions, ...options };
    
    try {
      await this.checkRateLimit();
      
      const response = await this.client.get('/jobs', {
        params: {
          keywords: params.keywords.join(','),
          location: params.locations.join(','),
          experienceLevel: params.experienceLevel.join(','),
          count: params.limit,
          postedSince: params.postedSince * 3600 // Convert hours to seconds
        }
      });
      
      console.log(`📊 LinkedIn API returned ${response.data.elements?.length || 0} jobs`);
      
      const jobs = (response.data.elements || []).map(this.transformJobData);
      console.log(`🔄 Transformed ${jobs.length} jobs`);
      
      return jobs;
      
    } catch (error) {
      console.error('❌ Failed to fetch LinkedIn jobs:', error.message);
      
      // Implement retry logic for 429 errors
      if (error.response?.status === 429) {
        const retryAfter = error.response.headers['retry-after'] || 3600;
        console.log(`🔄 Rate limited, retry after ${retryAfter} seconds`);
        await this.delay(retryAfter * 1000);
        return this.fetchJobs(params);
      }
      
      throw error;
    }
  }

  transformJobData(linkedinJob) {
    return {
      external_id: `linkedin_${linkedinJob.id}`,
      source: 'linkedin',
      title: linkedinJob.title || '',
      company: linkedinJob.companyName || '',
      location: linkedinJob.formattedLocation || linkedinJob.location || '',
      country: this.extractCountry(linkedinJob.formattedLocation || linkedinJob.location || ''),
      description: linkedinJob.description?.text || '',
      url: linkedinJob.applyMethod?.companyApplyUrl || linkedinJob.jobUrl || '',
      posted_date: linkedinJob.listedAt ? new Date(linkedInJob.listedAt) : new Date(),
      salary_range: this.formatSalary(linkedinJob.salary),
      min_salary: linkedinJob.salary?.amount || null,
      max_salary: linkedinJob.salary?.amount ? linkedinJob.salary.amount * 1.5 : null,
      currency: linkedinJob.salary?.currency || 'USD',
      experience_range: this.determineExperienceRange(linkedinJob.experience),
      min_experience: this.parseExperience(linkedinJob.experience),
      max_experience: this.parseExperience(linkedinJob.experience) ? this.parseExperience(linkedinJob.experience) + 2 : null,
      skills: this.extractSkills(linkedinJob.description?.text || ''),
      role_type: this.determineRoleType(linkedinJob.title),
      remote_option: linkedinJob.workRemoteAllowed || false,
      company_size: linkedinJob.companySize || '',
      raw_data: linkedinJob
    };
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
    if (!salary) return '';
    
    const { amount, currency } = salary;
    if (!amount) return '';
    
    if (currency === 'USD') {
      return `$${amount.toLocaleString()}${salary.compensationType === 'YEARLY' ? '/year' : '/hr'}`;
    }
    
    return `${amount.toLocaleString()} ${currency}`;
  }

  determineExperienceRange(experience) {
    if (!experience) return 'Not specified';
    
    if (experience.includes('Entry') || experience.includes('Associate') || experience.includes('0-2')) {
      return '0-3 years';
    }
    if (experience.includes('Mid-Senior') || experience.includes('3-5')) {
      return '3-5 years';
    }
    
    return '5+ years';
  }

  parseExperience(experience) {
    if (!experience) return null;
    
    const match = experience.match(/(\d+)/);
    return match ? parseInt(match[1]) : null;
  }

  extractSkills(description) {
    const skills = [
      'sql', 'postgresql', 'databases', 'dashboard', 'reporting',
      'apis', 'integrations', 'automation', 'workflows', 'cloud',
      'python', 'scripting', 'analytics', 'data', 'operations',
      'solutions', 'support', 'technical', 'implementation'
    ];
    
    const descriptionLower = description.toLowerCase();
    const foundSkills = skills.filter(skill => descriptionLower.includes(skill));
    
    return foundSkills;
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
}

module.exports = LinkedInAPI;