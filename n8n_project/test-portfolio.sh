#!/bin/bash

# Test Script for Production AI Client Operations System
# RaveIntelligence Portfolio Demonstration

echo "========================================"
echo "Portfolio Workflow Testing Script"
echo "========================================"
echo ""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Base URL
BASE_URL="http://localhost:5678"

echo -e "${BLUE}Test 1: High Priority Sales Request${NC}"
echo "Expected: intent=sales, priority=high, CRM high-priority integration"
echo ""
curl -X POST $BASE_URL/webhook/client-request \
  -H "Content-Type: application/json" \
  -d '{
    "client_name": "Sarah Miller",
    "email": "sarah@bigcorp.com",
    "message": "We need AI automation for 50+ employees. What are your enterprise pricing options? This is urgent.",
    "source": "linkedin"
  }' | jq '.'

echo ""
echo "----------------------------------------"
echo ""

sleep 2

echo -e "${BLUE}Test 2: Support Request from Returning Client${NC}"
echo "Expected: intent=support, is_returning_client=false on first call"
echo ""
curl -X POST $BASE_URL/webhook/client-request \
  -H "Content-Type: application/json" \
  -d '{
    "client_name": "John Doe",
    "email": "john@startup.io",
    "message": "I need help setting up the n8n integration with our CRM"
  }' | jq '.'

echo ""
echo "----------------------------------------"
echo ""

sleep 2

echo -e "${BLUE}Test 3: Second Request from Same Client${NC}"
echo "Expected: is_returning_client=true, total_previous_requests=1"
echo ""
curl -X POST $BASE_URL/webhook/client-request \
  -H "Content-Type: application/json" \
  -d '{
    "client_name": "John Doe",
    "email": "john@startup.io",
    "message": "The API integration isnt working. Need urgent help."
  }' | jq '.'

echo ""
echo "----------------------------------------"
echo ""

sleep 2

echo -e "${BLUE}Test 4: Consultation Request${NC}"
echo "Expected: intent=consultation, priority=medium"
echo ""
curl -X POST $BASE_URL/webhook/client-request \
  -H "Content-Type: application/json" \
  -d '{
    "client_name": "Alice Johnson",
    "email": "alice@techstartup.com",
    "message": "Can we schedule a demo of your AI automation platform? Wed like to see how it works."
  }' | jq '.'

echo ""
echo "----------------------------------------"
echo ""

sleep 2

echo -e "${BLUE}Test 5: Validation Error (Missing Fields)${NC}"
echo "Expected: 400 error with detailed message"
echo ""
curl -X POST $BASE_URL/webhook/client-request \
  -H "Content-Type: application/json" \
  -d '{
    "client_name": "Test User"
  }' | jq '.'

echo ""
echo "----------------------------------------"
echo ""

sleep 2

echo -e "${BLUE}Test 6: Dashboard Analytics${NC}"
echo "Expected: Statistics for last 7 days"
echo ""
curl -X GET $BASE_URL/webhook/dashboard/stats | jq '.'

echo ""
echo "----------------------------------------"
echo ""

echo -e "${GREEN}✅ All tests completed!${NC}"
echo ""
echo -e "${YELLOW}Next Steps:${NC}"
echo "1. Check database records:"
echo "   psql -h localhost -U ashlin -d n8n -c \"SELECT client_name, email, intent, priority, ai_provider, fallback_used FROM client_requests ORDER BY created_at DESC LIMIT 5;\""
echo ""
echo "2. View client activity summary:"
echo "   psql -h localhost -U ashlin -d n8n -c \"SELECT * FROM client_activity_summary;\""
echo ""
echo "3. Check daily performance:"
echo "   psql -h localhost -U ashlin -d n8n -c \"SELECT * FROM daily_performance;\""
echo ""
echo "4. Test fallback by stopping Ollama:"
echo "   docker stop <ollama-container-id>"
echo "   Then run Test 1 again - it should use rule-based fallback"
echo ""
echo "========================================"
