/**
 * LinkedIn Premium Web Scraper
 * Uses your LinkedIn Premium account with browser automation
 */

const puppeteer = require('puppeteer');
const { JobScorer } = require('./job-scorer');

class LinkedInPremiumScraper {
  constructor() {
    this.browser = null;
    this.page = null;
    this.scorer = new JobScorer();
    
    this.credentials = {
      email: process.env.LINKEDIN_EMAIL,
      password: process.env.LINKEDIN_PASSWORD
    };
  }

  async initialize() {
    console.log('🛡️ Initializing LinkedIn Premium scraper...');
    
    try {
      // Validate credentials
      if (!this.credentials.email || !this.credentials.password) {
        throw new Error('LinkedIn credentials not configured in .env');
      }
      
      // Launch browser with stealth settings
      this.browser = await puppeteer.launch({
        headless: process.env.NODE_ENV === 'production',
        args: [
          '--disable-blink-features=AutomationControlled',
          '--disable-features=TranslateUI',
          '--disable-features=AutomationInfobar',
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage'
        ],
        defaultViewport: {
          width: 1366,
          height: 768
        }
      });
      
      this.page = await this.browser.newPage();
      
      console.log('✅ Browser launched successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize browser:', error.message);
      throw error;
    }
  }

  async scrapeJobs(options = {}) {
    const defaultOptions = {
      keywords: ['Technical Solutions Engineer', 'Data Analyst', 'Platform Support'],
      locations: ['India', 'Ireland'],
      experienceLevels: ['Entry', 'Associate'],
      limit: 50,
      postedWithinHours: 24
    };
    
    const config = { ...defaultOptions, ...options };
    
    try {
      console.log('🔍 Starting LinkedIn job scraping...');
      console.log(`📊 Keywords: ${config.keywords.join(', ')}`);
      console.log(`📍 Locations: ${config.locations.join(', ')}`);
      
      if (!this.page) {
        this.page = await this.browser.newPage();
      }
      
      // Step 1: Login to LinkedIn
      await this.loginToLinkedIn();
      
      // Step 2: Navigate to job search
      await this.navigateToJobSearch(config);
      
      // Step 3: Perform search and extract jobs
      const jobs = await this.extractJobsFromSearch(config);
      
      // Step 4: Process and score jobs
      const scoredJobs = this.scorer.scoreJobs(jobs);
      
      console.log(`✅ Successfully scraped and scored ${scoredJobs.length} jobs`);
      
      return scoredJobs;
      
    } catch (error) {
      console.error('❌ Job scraping failed:', error.message);
      throw error;
    }
  }

  async loginToLinkedIn() {
    console.log('🔐 Logging into LinkedIn...');
    
    try {
      await this.page.goto('https://www.linkedin.com/login', {
        waitUntil: 'networkidle2'
      });
      
      // Fill login form
      await this.page.waitForSelector('#username', { timeout: 10000 });
      await this.page.type('#username', this.credentials.email);
      
      await this.page.waitForSelector('#password', { timeout: 5000 });
      await this.page.type('#password', this.credentials.password);
      
      // Click login button
      await Promise.all([
        this.page.waitForSelector('button[type="submit"]', { timeout: 5000 }),
        this.page.click('button[type="submit"]')
      ]);
      
      // Wait for navigation to feed
      await this.page.waitForNavigation({ 
        waitUntil: 'networkidle2',
        timeout: 15000 
      });
      
      // Handle any potential 2FA or security checks
      await this.handleSecurityChecks();
      
      console.log('✅ Successfully logged into LinkedIn');
      
    } catch (error) {
      console.error('❌ LinkedIn login failed:', error.message);
      throw error;
    }
  }

  async navigateToJobSearch(config) {
    console.log('🔍 Navigating to LinkedIn job search...');
    
    try {
      // Go to LinkedIn jobs page
      await this.page.goto('https://www.linkedin.com/jobs/', {
        waitUntil: 'networkidle2'
      });
      
      // Fill search parameters
      await this.fillSearchForm(config);
      
      // Submit search
      await Promise.all([
        this.page.waitForSelector('button[aria-label*="Search"]', { timeout: 10000 }),
        this.page.click('button[aria-label*="Search"]')
      ]);
      
      // Wait for results to load
      await this.page.waitForSelector('.jobs-search__results-list', {
        timeout: 15000
      });
      
      console.log('✅ Job search completed successfully');
      
    } catch (error) {
      console.error('❌ Job search navigation failed:', error.message);
      throw error;
    }
  }

  async fillSearchForm(config) {
    console.log('📝 Filling search form...');
    
    try {
      // Keywords
      await this.page.waitForSelector('.search-global-typeahead__input', { timeout: 10000 });
      await this.page.type('.search-global-typeahead__input', config.keywords.join(' '), {
        delay: 100
      });
      
      // Location
      await this.page.waitForSelector('input[placeholder*="City, state, or country"]', { timeout: 5000 });
      await this.page.type('input[placeholder*="City, state, or country"]', config.locations.join(', '), {
        delay: 100
      });
      
      // Experience level
      if (config.experienceLevels && config.experienceLevels.length > 0) {
        // Click experience filter
        await this.page.click('button[aria-label*="Experience level"]');
        await this.page.waitForTimeout(2000);
        
        // Select experience levels
        for (const level of config.experienceLevels) {
          await this.page.waitForSelector(`li[data-test-id="${level}"]`, { timeout: 5000 });
          await this.page.click(`li[data-test-id="${level}"]`);
          await this.page.waitForTimeout(1000);
        }
      }
      
      console.log('✅ Search form filled successfully');
      
    } catch (error) {
      console.error('❌ Failed to fill search form:', error.message);
      throw error;
    }
  }

  async extractJobsFromSearch(config) {
    console.log('📊 Extracting job listings...');
    
    try {
      // Wait for job listings to load
      await this.page.waitForSelector('.jobs-search__results-list li', {
        timeout: 15000
      });
      
      // Extract job information from each card
      const jobs = await this.page.evaluate(() => {
        const jobCards = document.querySelectorAll('.jobs-search__results-list li');
        
        return Array.from(jobCards).map(element => {
          const titleElement = element.querySelector('h3');
          const companyElement = element.querySelector('.job-result-card__subtitle');
          const locationElement = element.querySelector('.job-result-card__location');
          const timeElement = element.querySelector('time');
          const linkElement = element.querySelector('a');
          const descriptionElement = element.querySelector('.job-result-card__snippet');
          
          return {
            title: titleElement ? titleElement.innerText : '',
            company: companyElement ? companyElement.innerText : '',
            location: locationElement ? locationElement.innerText : '',
            postedDate: timeElement ? timeElement.getAttribute('datetime') : '',
            url: linkElement ? linkElement.href : '',
            description: descriptionElement ? descriptionElement.innerText : ''
          };
        });
      });
      
      console.log(`✅ Extracted ${jobs.length} job listings`);
      
      return jobs;
      
    } catch (error) {
      console.error('❌ Failed to extract jobs:', error.message);
      throw error;
    }
  }

  async handleSecurityChecks() {
    try {
      const url = this.page.url();
      
      // Check if we're on a security page
      if (url.includes('/challenge') || url.includes('/checkpoint')) {
        console.log('🔒 Security verification detected');
        console.log('💡 Manual intervention may be required');
        
        // Wait a bit for manual intervention
        await this.page.waitForTimeout(30000);
        
        // Check if still on security page
        const currentUrl = this.page.url();
        if (currentUrl.includes('/challenge') || currentUrl.includes('/checkpoint')) {
          console.log('⚠️ Still on security page - pausing');
          return false; // Need manual intervention
        }
      }
      
      return true; // Security checks passed
      
    } catch (error) {
      console.log('⚠️ Security check completed with warnings:', error.message);
      return true; // Continue anyway
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
      console.log('🔚 LinkedIn scraper closed');
    }
  }
}

module.exports = LinkedInPremiumScraper;