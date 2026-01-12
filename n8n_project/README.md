# N8N AI Client Operations System

## Overview

This project implements a comprehensive AI-powered client request processing system using N8N automation workflows. The system is designed for RaveIntelligence, an AI automation consulting agency, to intelligently classify, prioritize, and manage incoming client inquiries with full operational monitoring and error handling.

The solution features two main workflow implementations: a simplified version for basic AI classification and a production-grade version with advanced features including CRM integration, error monitoring, and analytics.

## Architecture

### Core Components

- **N8N Workflow Engine**: Orchestrates the entire request processing pipeline
- **Ollama AI Integration**: Local LLM for intelligent request classification
- **PostgreSQL Database**: Persistent storage for client requests and error logs
- **REST API Endpoints**: Webhook-based API for client submissions and analytics
- **Error Monitoring System**: Comprehensive logging and alerting for operational visibility

### Workflow Architecture

```
Client Request → Validation → AI Classification → Priority Routing → CRM Integration → Database Storage → Success Response
                                      ↓
Error Monitoring → PostgreSQL Logging → Analytics API
```

## Features

### Core Functionality

- **Intelligent Request Classification**: Automatic categorization of client inquiries (sales, support, consultation, other)
- **Priority Assessment**: Dynamic priority scoring (high, medium, low) based on intent and content
- **Returning Client Detection**: Automatic identification of repeat clients with historical context
- **Fallback Processing**: Graceful handling of AI service failures with manual processing paths

### Production Features

- **CRM Integration Simulation**: Automated contact creation and task assignment
- **Error Monitoring**: Real-time error tracking with severity classification
- **Analytics Dashboard**: REST API providing request metrics and trends
- **Operational Resilience**: Comprehensive error handling and retry mechanisms

### Data Management

- **Structured Database Schema**: 17-column client requests table with advanced indexing
- **Audit Trail**: Complete request lifecycle tracking with timestamps
- **Search Optimization**: Indexed queries for fast analytics and reporting

## Installation

### Prerequisites

- Docker and Docker Compose
- Node.js 16+ (for local development)
- PostgreSQL 13+ (provided via Docker)
- Ollama with Llama2 model

### Quick Start

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd n8n-project
   ```

2. Start the services:
   ```bash
   docker-compose up -d
   ```

3. Verify Ollama is running:
   ```bash
   curl http://localhost:11434/api/tags
   ```

4. Import workflows into N8N:
   - Access N8N at http://localhost:5678
   - Import `workflow.json` (simple version) or `workflow-portfolio.json` (production version)
   - Import `workflow-error-notifications.json` for error monitoring

5. Initialize database:
   ```bash
   psql -h localhost -U ashlin -d n8n -f schema-enhanced.sql
   ```

## Configuration

### Environment Variables

Create a `.env` file in the project root:

```env
POSTGRES_DB=n8n
POSTGRES_USER=ashlin
POSTGRES_PASSWORD=password
OLLAMA_BASE_URL=http://host.docker.internal:11434
N8N_ENCRYPTION_KEY=your-encryption-key
```

### N8N Credentials

Configure the following credentials in N8N UI:

- **PostgreSQL Connection**: Database connection string for client data storage
- **Ollama API**: HTTP request credentials for AI classification

## Usage

### API Endpoints

#### Submit Client Request

```bash
curl -X POST http://localhost:5678/webhook/client-request \
  -H "Content-Type: application/json" \
  -d '{
    "client_name": "John Smith",
    "email": "john@company.com",
    "message": "We need AI automation for our customer service workflow"
  }'
```

**Response:**
```json
{
  "status": "success",
  "data": {
    "client_name": "John Smith",
    "intent": "sales",
    "priority": "high",
    "summary": "Enterprise AI automation inquiry",
    "response": "Thank you for your interest..."
  }
}
```

#### Analytics Dashboard

```bash
curl -s http://localhost:5678/webhook/dashboard/stats | jq '.'
```

**Response:**
```json
{
  "status": "success",
  "period": "last_7_days",
  "stats": {
    "total_requests": "42",
    "unique_clients": "38",
    "priority_breakdown": {
      "high": "15",
      "medium": "20",
      "low": "7"
    }
  }
}
```

#### Error Monitoring

```bash
curl -s http://localhost:5678/webhook/errors/recent | jq '.'
```

### Workflow Selection

#### Simple Workflow (`workflow.json`)

- Basic validation and AI classification
- Direct database storage
- Suitable for development and testing

#### Production Workflow (`workflow-portfolio.json`)

- Advanced priority routing and CRM integration
- Comprehensive error handling
- Full analytics and monitoring
- Recommended for production use

## Database Schema

### Client Requests Table

```sql
CREATE TABLE client_requests (
  id SERIAL PRIMARY KEY,
  client_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  intent VARCHAR(50) CHECK (intent IN ('sales', 'support', 'consultation', 'other')),
  priority VARCHAR(20) CHECK (priority IN ('high', 'medium', 'low')),
  priority_score INTEGER DEFAULT 2,
  summary TEXT,
  is_returning_client BOOLEAN DEFAULT FALSE,
  total_previous_requests INTEGER DEFAULT 0,
  ai_provider VARCHAR(50) DEFAULT 'ollama',
  fallback_used BOOLEAN DEFAULT FALSE,
  crm_contact_id VARCHAR(100),
  crm_task_id VARCHAR(100),
  request_timestamp TIMESTAMP,
  processed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_created_at ON client_requests (created_at DESC);
CREATE INDEX idx_client_email ON client_requests (email);
CREATE INDEX idx_intent ON client_requests (intent);
CREATE INDEX idx_priority ON client_requests (priority);
CREATE INDEX idx_crm_contact ON client_requests (crm_contact_id);
```

### Error Logs Table

```sql
CREATE TABLE error_logs (
  id SERIAL PRIMARY KEY,
  workflow_name TEXT NOT NULL,
  node_name TEXT NOT NULL,
  error_type VARCHAR(100),
  error_message TEXT,
  error_stack TEXT,
  input_data JSONB,
  retry_count INTEGER DEFAULT 0,
  resolved BOOLEAN DEFAULT FALSE,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## Testing

### Automated Testing

Run the comprehensive test suite:

```bash
./test-portfolio.sh
```

This script tests:

- Validation logic (pass/fail scenarios)
- AI classification accuracy
- Database operations
- Error handling and fallbacks
- API endpoint responses

### Manual Testing

#### Validation Tests

```bash
# Valid request
curl -X POST http://localhost:5678/webhook/client-request \
  -H "Content-Type: application/json" \
  -d '{"client_name":"Test","email":"test@test.com","message":"Valid request"}'

# Invalid request (missing fields)
curl -X POST http://localhost:5678/webhook/client-request \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","message":"Missing client_name"}'
```

#### Performance Testing

```bash
# Load test with multiple requests
for i in {1..10}; do
  curl -X POST http://localhost:5678/webhook/client-request \
    -H "Content-Type: application/json" \
    -d "{\"client_name\":\"Load Test $i\",\"email\":\"load$i@test.com\",\"message\":\"Performance test request $i\"}" &
done
```

### Test Data Generation

```sql
-- Insert test data
INSERT INTO client_requests (client_name, email, message, intent, priority) VALUES
('Test Client 1', 'test1@company.com', 'Sales inquiry', 'sales', 'high'),
('Test Client 2', 'test2@company.com', 'Support request', 'support', 'medium'),
('Test Client 3', 'test3@company.com', 'Consultation needed', 'consultation', 'high');
```

## Monitoring and Observability

### Error Monitoring

The system includes comprehensive error tracking:

- **Automatic Severity Classification**: Errors categorized as high, medium, low
- **Context Preservation**: Full error details with input data
- **Retry Tracking**: Failed operation retry counts
- **Alert Integration**: Ready for Slack/PagerDuty integration

### Metrics and Analytics

- **Request Volume**: Daily/weekly/monthly request counts
- **Intent Distribution**: Breakdown by inquiry type
- **Priority Analysis**: High-priority request tracking
- **Client Retention**: Returning client identification
- **AI Performance**: Fallback usage and success rates

### Health Checks

```bash
# Database connectivity
psql -h localhost -U ashlin -d n8n -c "SELECT COUNT(*) FROM client_requests;"

# Ollama service
curl http://localhost:11434/api/tags

# N8N workflows
curl http://localhost:5678/rest/workflows
```

## Troubleshooting

### Common Issues

#### Ollama Connection Timeout

**Error:** AI classification timeout

**Solution:** Increase timeout in workflow HTTP Request node or reduce AI prompt complexity

#### Database Connection Failed

**Error:** PostgreSQL credentials invalid

**Solution:** Verify N8N credentials configuration matches docker-compose environment

#### Validation Errors

**Error:** Missing required fields

**Solution:** Ensure client_name, email, and message are provided in request body

#### Workflow Not Triggering

**Issue:** Webhook not responding

**Solution:** Check N8N logs and verify workflow is active and webhook path matches

### Debug Commands

```bash
# View N8N logs
docker-compose logs n8n

# Check workflow executions
psql -h localhost -U ashlin -d n8n -c "SELECT * FROM execution_entity ORDER BY startedAt DESC LIMIT 5;"

# Verify database connectivity
psql -h localhost -U ashlin -d n8n -c "\dt"

# Test Ollama directly
curl http://localhost:11434/api/chat -X POST -H "Content-Type: application/json" -d '{"model":"llama2","messages":[{"role":"user","content":"Hello"}]}'
```

## Development

### Local Development Setup

1. Install dependencies:
   ```bash
   npm install -g @n8n/cli
   ```

2. Run N8N locally:
   ```bash
   n8n start
   ```

3. Import workflows via UI or CLI:
   ```bash
   n8n import:workflow workflow-portfolio.json
   ```

### Workflow Modification

- Use N8N visual editor for workflow changes
- Export updated workflows for version control
- Test modifications with the automated test suite

### Extending the System

#### Adding New Intent Categories

1. Update database check constraints
2. Modify AI prompt in Build Ollama Request node
3. Update priority routing logic

#### Integrating Real CRM

1. Replace CRM simulation node with actual API calls
2. Add authentication credentials
3. Update error handling for API failures

## Security Considerations

- **Input Validation**: All inputs validated before processing
- **SQL Injection Prevention**: Parameterized queries used throughout
- **Credential Management**: Sensitive data stored in N8N credential store
- **Error Information Disclosure**: Error messages sanitized for client responses

## Performance Optimization

- **Database Indexing**: Optimized indexes for common query patterns
- **AI Caching**: Consider caching frequent AI responses
- **Connection Pooling**: PostgreSQL connection pooling enabled
- **Async Processing**: Non-blocking workflow execution

## Deployment

### Production Deployment

1. Configure production database
2. Set up monitoring and alerting
3. Configure backup strategies
4. Enable SSL/TLS encryption
5. Set up load balancing for high availability

### Scaling Considerations

- **Horizontal Scaling**: Multiple N8N instances behind load balancer
- **Database Scaling**: Read replicas for analytics queries
- **AI Scaling**: Multiple Ollama instances or cloud AI service fallback
- **Caching Layer**: Redis for session and result caching

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes with comprehensive testing
4. Submit a pull request with detailed description

## License

This project is licensed under the MIT License. See LICENSE file for details.

## Support

For issues and questions:

- Check the troubleshooting section
- Review N8N documentation
- Examine application logs
- Create an issue in the repository

## Changelog

### Version 1.0.0

- Initial release with basic AI classification
- PostgreSQL integration
- Error monitoring system
- Analytics dashboard
- Production workflow with CRM integration

### Future Enhancements

- Real CRM system integration
- Advanced AI models support
- Multi-language processing
- Real-time dashboard
- Automated reporting
- Machine learning for intent classification accuracy

---

This system demonstrates enterprise-grade automation with AI integration, comprehensive error handling, and operational monitoring - suitable for production deployment in a consulting agency environment.