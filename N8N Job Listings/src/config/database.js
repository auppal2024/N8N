/**
 * Database Configuration
 */

const config = {
  development: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT) || 5432,
    database: process.env.POSTGRES_DB || 'joblistings',
    user: process.env.POSTGRES_USER || 'ashlin',
    password: process.env.POSTGRES_PASSWORD || '',
    ssl: false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  },
  test: {
    host: 'localhost',
    port: 5432,
    database: 'joblistings_test',
    user: process.env.POSTGRES_USER || 'ashlin',
    password: process.env.POSTGRES_PASSWORD || '',
    ssl: false,
    max: 1,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  }
};

module.exports = config;