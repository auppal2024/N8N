-- Job Listings Database Schema
-- Optimized for Technical Solutions Engineer / Data Analytics roles

-- Extension for better text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS btree_gin;

-- Core job listings table
CREATE TABLE IF NOT EXISTS job_listings (
    id SERIAL PRIMARY KEY,
    external_id VARCHAR(500) UNIQUE, -- Unique ID from source (LinkedIn, Indeed, etc.)
    source VARCHAR(50) NOT NULL, -- 'linkedin', 'indeed', 'google_jobs'
    title VARCHAR(500) NOT NULL,
    company VARCHAR(255) NOT NULL,
    location VARCHAR(255), -- Raw location string
    country VARCHAR(100), -- Parsed country (India, Ireland, etc.)
    description TEXT,
    url VARCHAR(1000),
    posted_date TIMESTAMP,
    salary_range VARCHAR(200),
    min_salary DECIMAL(10,2),
    max_salary DECIMAL(10,2),
    currency VARCHAR(10),
    experience_range VARCHAR(100), -- '0-3 years', '1-4 years', etc.
    min_experience INTEGER,
    max_experience INTEGER,
    skills TEXT[], -- Array of required skills
    role_type VARCHAR(100), -- 'solutions_engineer', 'data_analyst', 'support_engineer', etc.
    remote_option BOOLEAN DEFAULT FALSE,
    company_size VARCHAR(50), -- startup, mid_size, enterprise
    priority_score DECIMAL(3,2) DEFAULT 0, -- Your custom scoring algorithm
    processed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- User criteria for matching
CREATE TABLE IF NOT EXISTS user_criteria (
    id SERIAL PRIMARY KEY,
    skill_requirements TEXT[] DEFAULT '{}',
    preferred_locations TEXT[] DEFAULT '{}', -- ['India', 'Ireland']
    experience_range JSONB DEFAULT '{"min": 0, "max": 4}',
    salary_expectations JSONB DEFAULT '{"min": 0, "max": 0}', -- Use 0 for flexible
    priority_weights JSONB DEFAULT '{
        "role_function": 0.35,
        "skill_overlap": 0.25,
        "experience_fit": 0.15,
        "location": 0.1,
        "company_type": 0.1,
        "salary": 0.05
    }',
    keywords TEXT[] DEFAULT '{}', -- ['solutions', 'analytics', 'data', 'automation']
    exclude_keywords TEXT[] DEFAULT '{}', -- ['backend', 'ml', 'algorithms']
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Matching results table
CREATE TABLE IF NOT EXISTS job_matches (
    id SERIAL PRIMARY KEY,
    job_listing_id INTEGER REFERENCES job_listings(id),
    match_score DECIMAL(3,2) NOT NULL,
    breakdown JSONB, -- Detailed scoring breakdown
    matched_skills TEXT[],
    matched_keywords TEXT[],
    match_reasoning TEXT,
    reviewed BOOLEAN DEFAULT FALSE,
    applied BOOLEAN DEFAULT FALSE,
    application_date TIMESTAMP,
    application_followup DATE,
    notes TEXT,
    matched_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Notification history
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    job_match_id INTEGER REFERENCES job_matches(id),
    notification_type VARCHAR(20), -- 'slack', 'email', 'both'
    sent_at TIMESTAMP DEFAULT NOW(),
    response_received BOOLEAN DEFAULT FALSE
);

-- Error logging for failed API calls
CREATE TABLE IF NOT EXISTS error_logs (
    id SERIAL PRIMARY KEY,
    source VARCHAR(50) NOT NULL,
    error_type VARCHAR(100),
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    last_retry_at TIMESTAMP,
    fully_processed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- API rate limiting tracker
CREATE TABLE IF NOT EXISTS api_rate_limits (
    id SERIAL PRIMARY KEY,
    source VARCHAR(50) NOT NULL,
    last_call_at TIMESTAMP,
    calls_this_hour INTEGER DEFAULT 0,
    hourly_limit INTEGER DEFAULT 100,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(source)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_job_listings_source ON job_listings(source);
CREATE INDEX IF NOT EXISTS idx_job_listings_priority ON job_listings(priority_score DESC);
CREATE INDEX IF NOT EXISTS idx_job_listings_location ON job_listings(country);
CREATE INDEX IF NOT EXISTS idx_job_listings_posted ON job_listings(posted_date DESC);
CREATE INDEX IF NOT EXISTS idx_job_matches_score ON job_matches(match_score DESC);
CREATE INDEX IF NOT EXISTS idx_job_matches_reviewed ON job_matches(reviewed);
CREATE INDEX IF NOT EXISTS idx_job_listings_external ON job_listings(external_id);
CREATE INDEX IF NOT EXISTS idx_job_listings_title ON job_listings USING gin(title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_job_listings_company ON job_listings USING gin(company gin_trgm_ops);

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for automatic timestamp updates
CREATE TRIGGER update_job_listings_updated_at 
    BEFORE UPDATE ON job_listings 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_criteria_updated_at 
    BEFORE UPDATE ON user_criteria 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_job_matches_updated_at 
    BEFORE UPDATE ON job_matches 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default user criteria matching your profile
INSERT INTO user_criteria (
    skill_requirements,
    preferred_locations,
    experience_range,
    priority_weights,
    keywords,
    exclude_keywords
) VALUES (
    ARRAY['sql', 'postgresql', 'databases', 'dashboards', 'reporting', 'apis', 'integrations', 'automation', 'workflows', 'cloud', 'python', 'scripting'],
    ARRAY['India', 'Ireland'],
    '{"min": 0, "max": 4}',
    '{
        "role_function": 0.35,
        "skill_overlap": 0.25,
        "experience_fit": 0.15,
        "location": 0.1,
        "company_type": 0.1,
        "salary": 0.05
    }',
    ARRAY['solutions', 'analytics', 'data operations', 'automation', 'implementation', 'platform support', 'technical support', 'customer engineering', 'cloud support'],
    ARRAY['backend', 'ml', 'algorithms', 'competitive programming', 'compiler', 'kernel', 'infra-from-scratch']
);

-- Insert default API rate limits
INSERT INTO api_rate_limits (source, hourly_limit) VALUES
    ('linkedin', 100),
    ('indeed', 200),
    ('google_jobs', 50);