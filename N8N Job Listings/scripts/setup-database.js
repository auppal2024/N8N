/**
 * Setup and Test PostgreSQL Database
 */

require('dotenv').config();
const { DatabaseService } = require('../src/lib/database-service');

async function setupDatabase() {
  console.log('🧪 Testing database setup...');
  
  // Check required environment variables
  const requiredVars = ['POSTGRES_HOST', 'POSTGRES_PORT', 'POSTGRES_DB', 'POSTGRES_USER'];
  const missingVars = requiredVars.filter(varName => !process.env[varName]);
  
  if (missingVars.length > 0) {
    console.error('❌ Missing required environment variables:');
    missingVars.forEach(varName => {
      console.error(`  ${varName} not found in .env file`);
    });
    
    console.log('\n📝 Please add to .env file:');
    console.log('POSTGRES_HOST=localhost');
    console.log('POSTGRES_PORT=5432');
    console.log('POSTGRES_DB=joblistings');
    console.log('POSTGRES_USER=your_postgres_user');
    console.log('POSTGRES_PASSWORD=your_password');
    
    process.exit(1);
  }
  
  const db = new DatabaseService();
  
  try {
    // Test database connection
    console.log('🔌 Connecting to PostgreSQL...');
    await db.connect();
    console.log('✅ Database connection successful');
    
    // Test database operations
    console.log('📊 Testing database operations...');
    
    // Test storing a sample job
    const testJobs = [{
      external_id: 'test_job_123',
      source: 'test',
      title: 'Test Solutions Engineer',
      company: 'Test Company',
      location: 'Bangalore, India',
      country: 'India',
      description: 'Test job description for database setup verification.',
      url: 'https://example.com/test-job',
      posted_date: new Date(),
      salary_range: '$60,000 - $80,000',
      min_salary: 60000,
      max_salary: 80000,
      currency: 'USD',
      experience_range: '2-4 years',
      min_experience: 2,
      max_experience: 4,
      skills: ['sql', 'python', 'apis', 'automation'],
      score: 0.85,
      role_type: 'solutions_engineer',
      remote_option: false,
      company_size: 'mid_size',
      matchedSkills: ['sql', 'python', 'apis', 'automation'],
      matchedKeywords: ['solutions', 'engineer'],
      breakdown: {
        role_function: { score: 0.9 },
        skill_overlap: { score: 0.8 },
        experience_fit: { score: 0.9 },
        location: { score: 1.0 },
        company_type: { score: 0.7 },
        salary: { score: 0.6 }
      },
      reasoning: 'Strong role function match, good skill overlap, perfect experience level, preferred location, SaaS company preferred, good salary range'
    }];
    
    console.log('💾 Storing test job data...');
    const storedJobs = await db.storeJobs(testJobs);
    console.log(`✅ Stored ${storedJobs.length} test jobs`);
    
    // Test retrieval
    console.log('🔍 Testing data retrieval...');
    const highPriorityJobs = await db.getHighPriorityJobs();
    console.log(`✅ Retrieved ${highPriorityJobs.length} high priority jobs`);
    
    // Test statistics
    console.log('📈 Testing statistics queries...');
    const stats = await db.getDailyDigestStats();
    console.log('✅ Daily digest stats:', stats);
    
    // Clean up test data
    console.log('🧹 Cleaning up test data...');
    await db.pool.query('DELETE FROM job_listings WHERE source = \'test\'');
    console.log('✅ Test data cleaned up');
    
    console.log('\n🎉 Database setup test complete!');
    console.log('🔧 Database is ready for job listings storage');
    
    // Show database schema info
    console.log('\n📋 Database tables created:');
    const tables = await db.pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    
    tables.rows.forEach(table => {
      console.log(`  ✓ ${table.table_name}`);
    });
    
    await db.close();
    return true;
    
  } catch (error) {
    console.error('❌ Database setup failed:');
    
    if (error.code === 'ECONNREFUSED') {
      console.error('Connection refused - PostgreSQL not running');
      console.log('📝 Solution:');
      console.log('1. Start PostgreSQL service');
      console.log('2. On macOS: brew services start postgresql');
      console.log('3. On Linux: sudo service postgresql start');
      
    } else if (error.code === '3D000') {
      console.error('Database does not exist');
      console.log('📝 Solution:');
      console.log('1. Create database: createdb joblistings');
      console.log('2. Or run: psql -d postgres -c "CREATE DATABASE joblistings;"');
      
    } else if (error.code === '28P01') {
      console.error('Authentication failed - invalid credentials');
      console.log('📝 Solution:');
      console.log('1. Verify POSTGRES_USER is correct');
      console.log('2. Check POSTGRES_PASSWORD if required');
      console.log('3. Ensure user has database privileges');
      
    } else {
      console.error('Error:', error.message);
    }
    
    console.log('\n🔧 Database Setup Commands:');
    console.log('1. Start PostgreSQL: brew services start postgresql');
    console.log('2. Create database: createdb joblistings');
    console.log('3. Run schema: psql -d joblistings -f database_schema.sql');
    console.log('4. Test connection: npm run test:database');
    
    process.exit(1);
  }
}

// Run setup if called directly
if (require.main === module) {
  setupDatabase().catch(console.error);
}

module.exports = setupDatabase;