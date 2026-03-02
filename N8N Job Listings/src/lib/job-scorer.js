/**
 * Job Priority Scoring Algorithm
 * Optimized for Technical Solutions Engineer / Data Analytics roles
 */

class JobScorer {
  constructor() {
    // Weights from your specific preferences
    this.weights = {
      role_function: 0.35,      // Highest priority
      skill_overlap: 0.25,      // Your technical stack
      experience_fit: 0.15,     // 0-4 years range
      location: 0.10,           // India/Ireland focus
      company_type: 0.10,        // Mid-size/enterprise SaaS
      salary: 0.05              // Secondary consideration
    };

    // Keywords that boost priority (for role function match)
    this.priorityKeywords = [
      'solutions', 'analytics', 'data operations', 'automation', 
      'implementation', 'platform support', 'technical support', 
      'customer engineering', 'cloud support', 'data analyst',
      'solutions engineer', 'support engineer', 'technical analyst'
    ];

    // Keywords that decrease priority
    this.negativeKeywords = [
      'backend', 'ml', 'algorithms', 'competitive programming',
      'research', 'compiler', 'kernel', 'infra-from-scratch',
      'machine learning', 'ai engineer', 'data scientist'
    ];

    // Your technical skills for overlap matching
    this.userSkills = [
      'sql', 'postgresql', 'databases', 'dashboards', 'reporting',
      'apis', 'integrations', 'automation', 'workflows', 'cloud',
      'python', 'scripting', 'analytics', 'data', 'operations'
    ];

    this.preferredLocations = ['India', 'Ireland'];
  }

  scoreJobs(jobs) {
    if (!jobs || jobs.length === 0) return [];
    
    console.log(`📊 Scoring ${jobs.length} jobs...`);
    
    const scoredJobs = jobs.map(job => {
      const scoredJob = this.calculateScore(job);
      
      // Add metadata
      scoredJob.external_id = job.external_id;
      scoredJob.source = job.source;
      scoredJob.processed = false;
      
      console.log(`🎯 ${job.title}: ${scoredJob.score.toFixed(2)} - ${scoredJob.recommendation.message}`);
      
      return scoredJob;
    });

    // Sort by score descending
    const sortedJobs = scoredJobs.sort((a, b) => b.score - a.score);
    
    console.log(`✅ Scoring complete. Highest: ${(sortedJobs[0]?.score || 0).toFixed(2)}`);
    
    return sortedJobs;
  }

  calculateScore(job) {
    const breakdown = {};
    let finalScore = 0;

    // 1. Role Function Match (35% weight)
    breakdown.role_function = this.calculateRoleFunctionScore(job);
    finalScore += breakdown.role_function * this.weights.role_function;

    // 2. Skill Overlap Match (25% weight)
    breakdown.skill_overlap = this.calculateSkillOverlapScore(job);
    finalScore += breakdown.skill_overlap * this.weights.skill_overlap;

    // 3. Experience Fit (15% weight)
    breakdown.experience_fit = this.calculateExperienceFitScore(job);
    finalScore += breakdown.experience_fit * this.weights.experience_fit;

    // 4. Location Match (10% weight)
    breakdown.location = this.calculateLocationScore(job);
    finalScore += breakdown.location * this.weights.location;

    // 5. Company Type (10% weight)
    breakdown.company_type = this.calculateCompanyTypeScore(job);
    finalScore += breakdown.company_type * this.weights.company_type;

    // 6. Salary Range (5% weight)
    breakdown.salary = this.calculateSalaryScore(job);
    finalScore += breakdown.salary * this.weights.salary;

    const finalScoreClamped = Math.min(1, Math.max(0, finalScore));
    const recommendation = this.getRecommendation(finalScoreClamped);

    return {
      score: finalScoreClamped,
      breakdown: breakdown,
      recommendation: recommendation,
      matchedSkills: job.matchedSkills || [],
      matchedKeywords: job.matchedKeywords || [],
      reasoning: this.generateReasoning(breakdown, job)
    };
  }

  calculateRoleFunctionScore(job) {
    const title = (job.title || '').toLowerCase();
    const description = (job.description || '').toLowerCase();
    const combinedText = title + ' ' + description;

    let score = 0.1; // Base score
    const matchedKeywords = [];

    // Check for priority keywords
    this.priorityKeywords.forEach(keyword => {
      if (combinedText.includes(keyword.toLowerCase())) {
        score += 0.2; // Boost for each priority keyword
        matchedKeywords.push(keyword);
      }
    });

    // Penalize negative keywords
    this.negativeKeywords.forEach(keyword => {
      if (combinedText.includes(keyword.toLowerCase())) {
        score -= 0.15; // Penalty for irrelevant keywords
      }
    });

    // Bonus for specific role patterns
    if (title.includes('solutions') && title.includes('engineer')) score += 0.3;
    if (title.includes('data') && title.includes('analyst')) score += 0.3;
    if (title.includes('support') && title.includes('engineer')) score += 0.25;

    const matchedKeywordsData = matchedKeywords.length > 0 ? matchedKeywords : [];
    
    return {
      score: Math.min(1, Math.max(0, score)),
      matchedKeywords: matchedKeywordsData,
      analysis: `Found ${matchedKeywordsData.length} priority keywords`
    };
  }

  calculateSkillOverlapScore(job) {
    const jobText = ((job.skills ? job.skills.join(' ') : '') + ' ' + (job.description || '')).toLowerCase();
    let matchingSkills = [];
    let skillScore = 0;

    this.userSkills.forEach(skill => {
      if (jobText.includes(skill.toLowerCase())) {
        matchingSkills.push(skill);
        skillScore += 1;
      }
    });

    // Calculate overlap percentage with bonus for SQL/APIs
    matchingSkills.forEach(skill => {
      if (skill === 'sql' || skill === 'apis' || skill === 'postgresql') {
        skillScore += 0.5; // Bonus for core skills
      }
    });

    const finalScore = (skillScore / this.userSkills.length);
    
    return {
      score: Math.min(1, Math.max(0, finalScore)),
      matchedSkills: matchingSkills,
      analysis: `Matched ${matchingSkills.length}/${this.userSkills.length} skills`
    };
  }

  calculateExperienceFitScore(job) {
    const experience = job.min_experience || job.experience_range || 0;
    
    // Ideal: 0-4 years experience
    if (experience <= 4) {
      if (experience <= 3) return { score: 1.0, analysis: 'Perfect experience match (0-3 years)' };
      return { score: 0.8, analysis: 'Good experience match (3-4 years)' };
    }
    
    if (experience <= 6) return { score: 0.5, analysis: 'Acceptable experience (4-6 years)' };
    if (experience <= 8) return { score: 0.3, analysis: 'Higher experience than preferred (6-8 years)' };
    
    return { score: 0.1, analysis: 'Much higher experience than preferred (8+ years)' };
  }

  calculateLocationScore(job) {
    const location = (job.location || job.country || '').toLowerCase();
    
    if (location.includes('india')) return { score: 1.0, analysis: 'India location - preferred' };
    if (location.includes('ireland') || location.includes('dublin')) {
      return { score: 0.9, analysis: 'Ireland location - preferred' };
    }
    
    // Other locations get lower scores
    if (location.includes('asia')) return { score: 0.6, analysis: 'Asia location - acceptable' };
    if (location.includes('europe')) return { score: 0.5, analysis: 'Europe location - acceptable' };
    
    return { score: 0.1, analysis: 'Other location - less preferred' };
  }

  calculateCompanyTypeScore(job) {
    const company = (job.company || '').toLowerCase();
    const description = (job.description || '').toLowerCase();
    
    // Boost for product/SaaS/cloud companies
    const goodCompanyTerms = ['product', 'saas', 'cloud', 'data', 'analytics', 'platform'];
    let score = 0.5; // Neutral base score
    
    goodCompanyTerms.forEach(term => {
      if (company.includes(term) || description.includes(term)) {
        score += 0.4; // Boost for each term found
      }
    });
    
    return {
      score: Math.min(1, Math.max(0, score)),
      analysis: score > 0.7 ? 'SaaS/Product company preferred' : 'Company type neutral'
    };
  }

  calculateSalaryScore(job) {
    const salary = job.min_salary || job.salary_range || 0;
    if (!salary || salary === 0) {
      return { score: 0.5, analysis: 'No salary information available' };
    }
    
    // Simple scoring - adjust based on your expectations
    if (salary >= 80000) return { score: 0.8, analysis: 'Good salary range' };
    if (salary >= 60000) return { score: 0.6, analysis: 'Acceptable salary range' };
    if (salary >= 40000) return { score: 0.4, analysis: 'Low salary range' };
    
    return { score: 0.2, analysis: 'Very low salary range' };
  }

  getRecommendation(score) {
    if (score >= 0.8) return { 
      action: 'HIGH_PRIORITY', 
      color: '#00D084', 
      message: 'Excellent match - immediate email alert'
    };
    if (score >= 0.6) return { 
      action: 'MEDIUM_PRIORITY', 
      color: '#FFB400', 
      message: 'Good match - include in daily digest'
    };
    return { 
      action: 'LOW_PRIORITY', 
      color: '#FF4646', 
      message: 'Low match - archive, no notification'
    };
  }

  generateReasoning(breakdown, job) {
    const reasons = [];
    
    if (breakdown.role_function?.score >= 0.8) {
      reasons.push(`Strong role function match (${job.title})`);
    }
    
    if (breakdown.skill_overlap?.score >= 0.7) {
      reasons.push(`Good skill overlap (${breakdown.skill_overlap.matchedSkills.join(', ')})`);
    }
    
    if (breakdown.experience_fit?.score >= 0.8) {
      reasons.push(`Perfect experience level (${job.experience_range})`);
    }
    
    if (breakdown.location?.score >= 0.9) {
      reasons.push(`Preferred location (${job.country})`);
    }
    
    return reasons.join('; ');
  }
}

module.exports = JobScorer;