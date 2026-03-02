/**
 * Test LinkedIn API Connection
 */

require('dotenv').config();
const { LinkedInAPI } = require('../src/lib/linkedin-api');

async function testLinkedInAPI() {
  console.log('🧪 Testing LinkedIn API connection...');
  
  // Check required environment variables
  if (!process.env.LINKEDIN_ACCESS_TOKEN) {
    console.error('❌ LINKEDIN_ACCESS_TOKEN not found in .env file');
    console.log('📝 Please add your LinkedIn access token to .env file:');
    console.log('LINKEDIN_ACCESS_TOKEN=your_access_token_here');
    process.exit(1);
  }
  
  const linkedin = new LinkedInAPI();
  
  try {
    console.log('🔍 Testing LinkedIn job search...');
    
    // Test job search with your criteria
    const jobs = await linkedin.fetchJobs({
      keywords: ['Technical Solutions Engineer', 'Data Analyst'],
      locations: ['India', 'Ireland'],
      experienceLevel: ['Entry', 'Associate'],
      limit: 10, // Small number for testing
      postedSince: 24 // Last 24 hours
    });
    
    console.log(`✅ LinkedIn API test successful!`);
    console.log(`📊 Found ${jobs.length} sample jobs`);
    
    if (jobs.length > 0) {
      console.log('\n🎯 Sample job:');
      const sampleJob = jobs[0];
      console.log(`  Title: ${sampleJob.title}`);
      console.log(`  Company: ${sampleJob.company}`);
      console.log(`  Location: ${sampleJob.location}`);
      console.log(`  Score: ${sampleJob.score || 'Not scored yet'}`);
      console.log(`  Posted: ${sampleJob.posted_date?.toLocaleDateString() || 'Unknown'}`);
      
      if (sampleJob.skills?.length > 0) {
        console.log(`  Skills: ${sampleJob.skills.join(', ')}`);
      }
    }
    
    console.log('\n🎉 LinkedIn API is working correctly!');
    console.log('🔧 Ready for job scraping integration');
    
    return jobs;
  } catch (error) {
    console.error('❌ LinkedIn API test failed:');
    
    if (error.response) {
      console.error('Status:', error.response.status);
      
      if (error.response.status === 401) {
        console.error('Authentication failed - invalid or expired token');
        console.log('📝 Solution:');
        console.log('1. Generate new LinkedIn access token');
        console.log('2. Update LINKEDIN_ACCESS_TOKEN in .env file');
        console.log('3. Ensure LinkedIn Premium Career API is active');
      } else if (error.response.status === 403) {
        console.error('Access forbidden - API permissions issue');
        console.log('📝 Solution:');
        console.log('1. Check LinkedIn API permissions');
        console.log('2. Ensure Career Pages API is included in subscription');
      } else if (error.response.status === 429) {
        console.error('Rate limit exceeded - too many requests');
        console.log('📝 Solution:');
        console.log('1. Wait for rate limit to reset');
        console.log('2. Implement rate limiting in application');
      } else {
        console.error('Response:', error.response.data);
      }
    } else {
      console.error('Error:', error.message);
    }
    
    console.log('\n🔧 Troubleshooting LinkedIn API:');
    console.log('1. Verify LinkedIn Premium Career subscription is active');
    console.log('2. Check if Career Pages API is included');
    console.log('3. Generate fresh access token');
    console.log('4. Test with curl to verify API access');
    
    process.exit(1);
  }
}

// Run test if called directly
if (require.main === module) {
  testLinkedInAPI().catch(console.error);
}

module.exports = testLinkedInAPI;