-- Enhanced Database Schema for Production AI Client Operations System
-- Supports advanced features: AI fallback tracking, CRM integration, analytics

-- Drop existing tables if they exist
DROP TABLE IF EXISTS client_requests CASCADE;
DROP TABLE IF EXISTS error_logs CASCADE;
DROP TABLE IF EXISTS workflow_metrics CASCADE;

-- Main client requests table with enhanced tracking
CREATE TABLE client_requests (
    id SERIAL PRIMARY KEY,

    -- Client Information
    client_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    source VARCHAR(50) DEFAULT 'web',

    -- AI Classification
    intent VARCHAR(50),
    priority VARCHAR(20),
    priority_score INTEGER DEFAULT 2,
    summary TEXT,

    -- Client Context
    is_returning_client BOOLEAN DEFAULT FALSE,
    total_previous_requests INTEGER DEFAULT 0,

    -- AI System Metadata
    ai_provider VARCHAR(50) DEFAULT 'ollama',
    fallback_used BOOLEAN DEFAULT FALSE,

    -- Integration References
    crm_contact_id VARCHAR(100),
    crm_task_id VARCHAR(100),

    -- Timestamps
    request_timestamp TIMESTAMP,
    processed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- Indexes for performance
    CONSTRAINT valid_priority CHECK (priority IN ('high', 'medium', 'low')),
    CONSTRAINT valid_intent CHECK (intent IN ('sales', 'support', 'consultation', 'other'))
);

-- Enhanced error logging table
CREATE TABLE error_logs (
    id SERIAL PRIMARY KEY,
    workflow_name VARCHAR(255),
    node_name VARCHAR(255),
    error_type VARCHAR(100),
    error_message TEXT,
    error_stack TEXT,
    input_data JSONB,
    retry_count INTEGER DEFAULT 0,
    resolved BOOLEAN DEFAULT FALSE,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Workflow performance metrics table
CREATE TABLE workflow_metrics (
    id SERIAL PRIMARY KEY,
    workflow_name VARCHAR(255),
    execution_id VARCHAR(255),
    status VARCHAR(50), -- success, error, timeout
    duration_ms INTEGER,
    node_count INTEGER,
    error_count INTEGER,
    ai_provider VARCHAR(50),
    fallback_triggered BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for common queries
CREATE INDEX idx_client_email ON client_requests(email);
CREATE INDEX idx_created_at ON client_requests(created_at DESC);
CREATE INDEX idx_priority ON client_requests(priority);
CREATE INDEX idx_intent ON client_requests(intent);
CREATE INDEX idx_ai_provider ON client_requests(ai_provider);
CREATE INDEX idx_fallback_used ON client_requests(fallback_used);
CREATE INDEX idx_crm_contact ON client_requests(crm_contact_id);

-- Create index for analytics queries
CREATE INDEX idx_analytics_date ON client_requests(created_at, priority, intent);

-- Error logs indexes
CREATE INDEX idx_error_timestamp ON error_logs(timestamp DESC);
CREATE INDEX idx_error_resolved ON error_logs(resolved);
CREATE INDEX idx_error_node ON error_logs(node_name);

-- View for client activity summary
CREATE OR REPLACE VIEW client_activity_summary AS
SELECT
    email,
    client_name,
    COUNT(*) as total_requests,
    MAX(created_at) as last_request_date,
    MIN(created_at) as first_request_date,
    STRING_AGG(DISTINCT intent, ', ') as request_types,
    AVG(priority_score) as avg_priority_score,
    COUNT(CASE WHEN priority = 'high' THEN 1 END) as high_priority_count,
    MAX(crm_contact_id) as crm_contact_id
FROM client_requests
GROUP BY email, client_name;

-- View for daily performance metrics
CREATE OR REPLACE VIEW daily_performance AS
SELECT
    DATE(created_at) as date,
    COUNT(*) as total_requests,
    COUNT(DISTINCT email) as unique_clients,
    COUNT(CASE WHEN fallback_used = true THEN 1 END) as fallback_count,
    AVG(EXTRACT(EPOCH FROM (processed_at - request_timestamp)) * 1000) as avg_processing_time_ms,
    COUNT(CASE WHEN priority = 'high' THEN 1 END) as high_priority_count,
    COUNT(CASE WHEN intent = 'sales' THEN 1 END) as sales_count,
    COUNT(CASE WHEN intent = 'support' THEN 1 END) as support_count
FROM client_requests
WHERE created_at >= NOW() - INTERVAL '30 days'
GROUP BY DATE(created_at)
ORDER BY date DESC;

-- Seed some sample data for testing dashboard
INSERT INTO client_requests (
    client_name, email, message, intent, priority, priority_score,
    summary, source, is_returning_client, total_previous_requests,
    ai_provider, fallback_used, crm_contact_id,
    request_timestamp, processed_at, created_at
) VALUES
    ('Alice Johnson', 'alice@example.com', 'Interested in AI automation for our e-commerce business',
     'sales', 'high', 3, 'E-commerce AI automation inquiry', 'web', false, 0,
     'ollama', false, 'CRM-001', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),

    ('Bob Smith', 'bob@techcorp.com', 'Need help with n8n workflow integration',
     'support', 'medium', 2, 'Support request for n8n integration', 'email', true, 3,
     'ollama', false, 'CRM-002', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),

    ('Carol Williams', 'carol@startup.io', 'Can we schedule a demo?',
     'consultation', 'medium', 2, 'Demo request for AI consulting', 'web', false, 0,
     'fallback_rules', true, 'CRM-003', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours'),

    ('David Brown', 'david@agency.com', 'Emergency: API integration broken',
     'support', 'high', 3, 'Urgent API integration issue', 'phone', true, 8,
     'ollama', false, 'CRM-004', NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '30 minutes'),

    ('Eve Davis', 'eve@retail.com', 'What are your pricing options?',
     'sales', 'high', 3, 'Pricing inquiry for AI solutions', 'web', false, 0,
     'ollama', false, 'CRM-005', NOW() - INTERVAL '15 minutes', NOW() - INTERVAL '15 minutes', NOW() - INTERVAL '15 minutes');

-- Grant permissions (adjust as needed)
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_user;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO your_user;

COMMENT ON TABLE client_requests IS 'Main table storing all client requests with AI classification and CRM integration tracking';
COMMENT ON TABLE error_logs IS 'Comprehensive error logging for workflow debugging and monitoring';
COMMENT ON TABLE workflow_metrics IS 'Performance metrics for workflow execution analysis';
COMMENT ON VIEW client_activity_summary IS 'Aggregated client activity for CRM dashboards';
COMMENT ON VIEW daily_performance IS 'Daily performance metrics for operational monitoring';
