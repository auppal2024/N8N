/**
 * Test n8n API Connection
 */

require('dotenv').config();
const { N8nAPI } = require('../src/lib/n8n-api');

async function testConnection() {
  console.log('🧪 Testing n8n connection...');
  
  const n8n = new N8nAPI();
  
  try {
    // Test basic connection
    const connected = await n8n.connect();
    
    if (connected) {
      console.log('✅ n8n API connection successful!');
      
      // Test workflow retrieval
      const workflows = await n8n.getWorkflows();
      console.log(`📋 Retrieved ${workflows.length} workflows from n8n`);
      
      // Test credentials (with proper error handling)
      try {
        const credentials = await n8n.getCredentials();
        console.log(`🔑 Found ${credentials.length} configured credentials`);
      } catch (credError) {
        console.log('⚠️ Credentials test failed - this is expected if no credentials are configured');
      }
      
      console.log('\n🎉 n8n connection test complete!');
      console.log('🔧 Ready for workflow creation and deployment');
      
      return true;
    }
  } catch (error) {
    console.error('❌ Connection test failed:');
    
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Response:', error.response.data);
    } else if (error.request) {
      console.error('No response received - is n8n running on localhost:5678?');
    } else {
      console.error('Error:', error.message);
    }
    
    console.log('\n🔧 Troubleshooting steps:');
    console.log('1. Make sure n8n is running on localhost:5678');
    console.log('2. Verify API key is enabled in n8n Settings');
    console.log('3. Check N8N_API_KEY in .env file');
    console.log('4. Try updating the API key in n8n interface');
    
    process.exit(1);
  }
}

// Run test if called directly
if (require.main === module) {
  testConnection().catch(console.error);
}

module.exports = testConnection;