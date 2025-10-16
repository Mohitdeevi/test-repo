// Advanced AI Text Reconstruction App
class AITextReconstructor {
  constructor() {
    this.initializeElements();
    this.setupEventListeners();
    this.setupAnimations();
  }

  initializeElements() {
    this.btn = document.getElementById("reconstructBtn");
    this.input = document.getElementById("inputFragment");
    this.report = document.getElementById("report");
    this.loading = document.getElementById("loading");
    this.loadingStatus = document.getElementById("loadingStatus");
    this.original = document.getElementById("original");
    this.analysis = document.getElementById("analysis");
    this.sources = document.getElementById("sources");
    this.insights = document.getElementById("insights");
    this.sourceCount = document.getElementById("sourceCount");
    this.reportTimestamp = document.getElementById("reportTimestamp");
    this.reportConfidence = document.getElementById("reportConfidence");
    this.processingTime = document.getElementById("processingTime");
    this.originalLength = document.getElementById("originalLength");
    this.originalWords = document.getElementById("originalWords");
    this.confidenceFill = document.getElementById("confidenceFill");
    this.confidenceText = document.getElementById("confidenceText");
    this.analytics = document.getElementById("analytics");
    this.related = document.getElementById("related");
    this.monitoring = document.getElementById("monitoring");
    this.context = document.getElementById("context");
    this.deepAnalysis = document.getElementById("deepAnalysis");
    this.includeImages = document.getElementById("includeImages");
  }

  setupEventListeners() {
    this.btn.addEventListener("click", () => this.handleReconstruction());
    this.input.addEventListener("input", () => this.handleInputChange());
    this.input.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.key === 'Enter') {
        this.handleReconstruction();
      }
    });
  }

  setupAnimations() {
    // Add entrance animations
    const elements = document.querySelectorAll('.input-section, .results-section');
    elements.forEach((el, index) => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(30px)';
      setTimeout(() => {
        el.style.transition = 'all 0.6s ease';
        el.style.opacity = '1';
        el.style.transform = 'translateY(0)';
      }, index * 200);
    });
  }

  handleInputChange() {
    const hasText = this.input.value.trim().length > 0;
    this.btn.style.opacity = hasText ? '1' : '0.6';
    this.btn.style.pointerEvents = hasText ? 'auto' : 'none';
  }

  async handleReconstruction() {
    const fragment = this.input.value.trim();
    if (!fragment) {
      this.showNotification("Please enter some text to analyze.", "warning");
      return;
    }

    this.showLoading();
    this.hideReport();

    try {
      const startTime = Date.now();
      const response = await this.fetchAnalysis(fragment);
      const processingTime = Date.now() - startTime;

      this.displayResults(response, processingTime);
      this.showReport();
      this.hideLoading();

      // Analytics
      this.trackAnalysis(fragment, response, processingTime);

    } catch (error) {
      console.error("Analysis error:", error);
      this.showNotification("Analysis failed. Please try again.", "error");
      this.hideLoading();
    }
  }

  async fetchAnalysis(fragment) {
    const response = await fetch("/api/reconstruct", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        fragment,
        options: {
          deepAnalysis: this.deepAnalysis.checked,
          includeImages: this.includeImages.checked
        }
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  }

  showLoading() {
    this.loading.classList.remove("hidden");
    this.btn.disabled = true;
    this.btn.style.opacity = "0.6";
    
    // Simulate progress updates
    const statuses = [
      "Initializing neural networks...",
      "Scraping Wikipedia sources...",
      "Analyzing Google Scholar...",
      "Processing news sources...",
      "Running AI analysis...",
      "Generating insights...",
      "Finalizing report..."
    ];

    let currentStatus = 0;
    const statusInterval = setInterval(() => {
      if (currentStatus < statuses.length) {
        this.loadingStatus.textContent = statuses[currentStatus];
        currentStatus++;
      } else {
        clearInterval(statusInterval);
      }
    }, 800);
  }

  hideLoading() {
    this.loading.classList.add("hidden");
    this.btn.disabled = false;
    this.btn.style.opacity = "1";
  }

  showReport() {
    this.report.classList.remove("hidden");
    this.report.classList.add("fade-in");
  }

  hideReport() {
    this.report.classList.add("hidden");
    this.report.classList.remove("fade-in");
  }

  displayResults(data, processingTime) {
    // Update metadata
    this.reportTimestamp.textContent = `Generated: ${new Date().toLocaleString()}`;
    this.reportConfidence.textContent = `Confidence: ${this.extractConfidence(data.analysis)}%`;
    this.processingTime.textContent = `Processing: ${processingTime}ms`;
    this.sourceCount.textContent = data.sources?.length || 0;

    // Update original fragment stats
    this.originalLength.textContent = `${data.original.length} chars`;
    this.originalWords.textContent = `${data.original.split(' ').length} words`;

    // Update confidence meter
    const confidence = this.extractConfidence(data.analysis);
    this.confidenceFill.style.width = `${confidence}%`;
    this.confidenceText.textContent = `${confidence}%`;

    // Display original fragment
    this.original.innerHTML = `
      <div class="fragment-display">
        <p class="fragment-text">${this.escapeHtml(data.original)}</p>
      </div>
    `;

    // Display AI analysis with markdown-like formatting
    this.analysis.innerHTML = `
      <div class="analysis-display">
        ${this.formatAnalysisText(data.analysis)}
      </div>
    `;

    // Display sources
    if (data.sources && data.sources.length > 0) {
      this.sources.innerHTML = `
        <div class="sources-display">
          <div class="sources-grid">
            ${data.sources.map(source => this.createSourceCard(source)).join('')}
          </div>
        </div>
      `;
    } else {
      this.sources.innerHTML = `
        <div class="no-sources">
          <i class="fas fa-exclamation-triangle"></i>
          <p>No sources found for this query</p>
        </div>
      `;
    }

    // Display insights
    this.insights.innerHTML = `
      <div class="insights-display">
        <div class="insights-list">
          ${this.extractInsights(data.analysis).map(insight => 
            `<div class="insight-item">
              <i class="fas fa-lightbulb"></i>
              <span>${insight}</span>
            </div>`
          ).join('')}
        </div>
      </div>
    `;

    // Display analytics
    this.analytics.innerHTML = `
      <div class="analytics-display">
        <div class="analytics-grid">
          <div class="analytics-item">
            <div class="analytics-value">${data.sources?.length || 0}</div>
            <div class="analytics-label">Sources Found</div>
          </div>
          <div class="analytics-item">
            <div class="analytics-value">${[...new Set(data.sources?.map(s => s.source) || [])].length}</div>
            <div class="analytics-label">Source Types</div>
          </div>
          <div class="analytics-item">
            <div class="analytics-value">${confidence}%</div>
            <div class="analytics-label">AI Confidence</div>
          </div>
          <div class="analytics-item">
            <div class="analytics-value">${processingTime}ms</div>
            <div class="analytics-label">Processing Time</div>
          </div>
        </div>
      </div>
    `;

    // Display related topics
    this.related.innerHTML = `
      <div class="related-display">
        <div class="related-topics">
          ${this.extractRelatedTopics(data.analysis).map(topic => 
            `<div class="topic-tag">${topic}</div>`
          ).join('')}
        </div>
      </div>
    `;

    // Display source monitoring dashboard
    this.monitoring.innerHTML = `
      <div class="monitoring-display">
        <div class="monitoring-grid">
          ${this.createSourceMonitors(data.sources)}
        </div>
      </div>
    `;

    // Display context analysis
    this.context.innerHTML = `
      <div class="context-display">
        <div class="context-grid">
          ${this.createContextAnalysis(data)}
        </div>
      </div>
    `;

    // Add scroll animation to results
    setTimeout(() => {
      this.report.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }

  createSourceCard(source) {
    const metaBadges = [];
    if (source.stars) metaBadges.push(`⭐ ${source.stars}`);
    if (source.points) metaBadges.push(`📊 ${source.points} pts`);
    if (source.authors) metaBadges.push(`👤 ${source.authors.split(',')[0]}`);

    return `
      <div class="source-card enhanced">
        <div class="source-header">
          <span class="source-type">${source.source}</span>
          <a href="${source.link}" target="_blank" class="source-link">
            <i class="fas fa-external-link-alt"></i>
          </a>
        </div>
        <h5 class="source-title">${this.escapeHtml(source.title)}</h5>
        <p class="source-snippet">${this.escapeHtml(source.snippet || 'No description available')}</p>
        ${metaBadges.length > 0 ? `
          <div class="source-meta">
            ${metaBadges.map(badge => `<span class="meta-badge">${badge}</span>`).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  createSourceMonitors(sources) {
    if (!sources || sources.length === 0) {
      return '<div class="no-sources"><p>No sources to monitor</p></div>';
    }

    const sourceTypes = [...new Set(sources.map(s => s.source))];
    
    return sourceTypes.map(sourceType => {
      const typeSources = sources.filter(s => s.source === sourceType);
      const avgLength = Math.round(typeSources.reduce((sum, s) => sum + (s.snippet?.length || 0), 0) / typeSources.length);
      
      return `
        <div class="source-monitor">
          <div class="source-name">
            <span class="source-status"></span>
            ${sourceType}
          </div>
          <div class="source-metrics">
            <span>Sources: ${typeSources.length}</span>
            <span>Avg Length: ${avgLength} chars</span>
          </div>
        </div>
      `;
    }).join('');
  }

  createContextAnalysis(data) {
    const contextItems = [
      {
        label: 'Text Complexity',
        value: this.analyzeTextComplexity(data.original)
      },
      {
        label: 'Source Diversity',
        value: this.analyzeSourceDiversity(data.sources)
      },
      {
        label: 'Content Themes',
        value: this.analyzeContentThemes(data.analysis)
      },
      {
        label: 'Reliability Score',
        value: this.calculateReliabilityScore(data.sources)
      }
    ];

    return contextItems.map(item => `
      <div class="context-item">
        <div class="context-label">${item.label}</div>
        <div class="context-value">${item.value}</div>
      </div>
    `).join('');
  }

  analyzeTextComplexity(text) {
    const words = text.split(' ').length;
    const sentences = text.split(/[.!?]+/).length;
    const avgWordsPerSentence = Math.round(words / sentences);
    
    if (avgWordsPerSentence > 20) return 'High complexity - Academic/Technical';
    if (avgWordsPerSentence > 15) return 'Medium complexity - Professional';
    return 'Low complexity - Casual/Simple';
  }

  analyzeSourceDiversity(sources) {
    if (!sources) return 'No sources available';
    
    const sourceTypes = [...new Set(sources.map(s => s.source))];
    const diversityScore = Math.min(sourceTypes.length * 20, 100);
    
    return `${sourceTypes.length} source types - ${diversityScore}% diversity`;
  }

  analyzeContentThemes(analysis) {
    if (!analysis) return 'Unable to analyze themes';
    
    const themes = [];
    if (analysis.toLowerCase().includes('technology')) themes.push('Technology');
    if (analysis.toLowerCase().includes('science')) themes.push('Science');
    if (analysis.toLowerCase().includes('history')) themes.push('History');
    if (analysis.toLowerCase().includes('politics')) themes.push('Politics');
    if (analysis.toLowerCase().includes('business')) themes.push('Business');
    
    return themes.length > 0 ? themes.join(', ') : 'General/Unspecified';
  }

  calculateReliabilityScore(sources) {
    if (!sources) return 'Unable to calculate';
    
    const reliabilityMap = {
      'Wikipedia': 90,
      'ArXiv': 95,
      'Stack Overflow': 85,
      'GitHub': 80,
      'Reddit': 60,
      'Hacker News': 75,
      'Medium': 70,
      'DuckDuckGo': 80,
      'Google Scholar': 90
    };
    
    const avgScore = Math.round(
      sources.reduce((sum, source) => sum + (reliabilityMap[source.source] || 50), 0) / sources.length
    );
    
    return `${avgScore}% reliability score`;
  }

  formatAnalysisText(text) {
    if (!text) return '<p>No analysis available</p>';
    
    // Convert markdown-like formatting to HTML
    return text
      .replace(/^## (.*$)/gim, '<h3>$1</h3>')
      .replace(/^### (.*$)/gim, '<h4>$1</h4>')
      .replace(/^\- (.*$)/gim, '<li>$1</li>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/\n\n/g, '</p><p>')
      .replace(/\n/g, '<br>')
      .replace(/^(.*)$/gm, '<p>$1</p>')
      .replace(/<p><h/g, '<h')
      .replace(/<\/h([1-6])><\/p>/g, '</h$1>')
      .replace(/<p><li>/g, '<ul><li>')
      .replace(/<\/li><\/p>/g, '</li></ul>')
      .replace(/<p><\/p>/g, '');
  }

  extractInsights(analysis) {
    if (!analysis) return ['No insights available'];
    
    const insights = [];
    const lines = analysis.split('\n');
    
    for (const line of lines) {
      if (line.includes('Key Insights') || line.includes('💡')) {
        // Extract bullet points or numbered items
        const nextLines = lines.slice(lines.indexOf(line) + 1, lines.indexOf(line) + 6);
        nextLines.forEach(l => {
          if (l.trim().startsWith('-') || l.trim().match(/^\d+\./)) {
            insights.push(l.trim().replace(/^[-•]\s*/, '').replace(/^\d+\.\s*/, ''));
          }
        });
        break;
      }
    }
    
    return insights.length > 0 ? insights : ['Analysis completed successfully'];
  }

  extractConfidence(analysis) {
    if (!analysis) return 75;
    
    const confidenceMatch = analysis.match(/(\d+)%/);
    return confidenceMatch ? parseInt(confidenceMatch[1]) : 75;
  }

  extractRelatedTopics(analysis) {
    if (!analysis) return ['Text Analysis', 'AI Processing'];
    
    const topics = [];
    const lines = analysis.split('\n');
    
    // Look for related topics or themes
    for (const line of lines) {
      if (line.includes('Related') || line.includes('Topics') || line.includes('Themes')) {
        const nextLines = lines.slice(lines.indexOf(line) + 1, lines.indexOf(line) + 5);
        nextLines.forEach(l => {
          if (l.trim().startsWith('-') || l.trim().match(/^\d+\./)) {
            topics.push(l.trim().replace(/^[-•]\s*/, '').replace(/^\d+\.\s*/, ''));
          }
        });
        break;
      }
    }
    
    // Fallback topics based on common themes
    if (topics.length === 0) {
      const commonTopics = ['Artificial Intelligence', 'Data Analysis', 'Text Processing', 'Machine Learning', 'Natural Language Processing'];
      return commonTopics.slice(0, 3);
    }
    
    return topics.slice(0, 5);
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
      <i class="fas fa-${type === 'error' ? 'exclamation-circle' : type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
      <span>${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    // Animate in
    setTimeout(() => notification.classList.add('show'), 100);
    
    // Remove after 5 seconds
    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => notification.remove(), 300);
    }, 5000);
  }

  trackAnalysis(fragment, response, processingTime) {
    // Simple analytics tracking
    const analytics = {
      timestamp: new Date().toISOString(),
      fragmentLength: fragment.length,
      sourcesFound: response.sources?.length || 0,
      processingTime,
      userAgent: navigator.userAgent
    };
    
    console.log('Analysis completed:', analytics);
    
    // Store in localStorage for basic analytics
    const history = JSON.parse(localStorage.getItem('analysisHistory') || '[]');
    history.unshift(analytics);
    history.splice(10); // Keep only last 10 analyses
    localStorage.setItem('analysisHistory', JSON.stringify(history));
  }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new AITextReconstructor();
});

// Add notification styles
const notificationStyles = `
  .notification {
    position: fixed;
    top: 20px;
    right: 20px;
    background: var(--bg-secondary);
    border: 1px solid var(--border-color);
    border-radius: 10px;
    padding: 15px 20px;
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--text-primary);
    font-weight: 500;
    z-index: 1000;
    transform: translateX(400px);
    opacity: 0;
    transition: all 0.3s ease;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
  }
  
  .notification.show {
    transform: translateX(0);
    opacity: 1;
  }
  
  .notification-error {
    border-color: var(--error-color);
    background: rgba(255, 107, 107, 0.1);
  }
  
  .notification-warning {
    border-color: var(--warning-color);
    background: rgba(255, 212, 59, 0.1);
  }
  
  .notification-info {
    border-color: var(--primary-color);
    background: rgba(0, 212, 255, 0.1);
  }
  
  .fragment-display, .analysis-display, .sources-display, .insights-display {
    animation: slideInUp 0.6s ease;
  }
  
  @keyframes slideInUp {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  
  .fragment-text {
    background: rgba(255, 255, 255, 0.05);
    padding: 15px;
    border-radius: 8px;
    border-left: 3px solid var(--primary-color);
    font-family: 'Courier New', monospace;
    line-height: 1.6;
  }
  
  .fragment-stats {
    display: flex;
    gap: 20px;
    margin-top: 10px;
    font-size: 14px;
    color: var(--text-muted);
  }
  
  .stat {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  
  .sources-grid {
    display: grid;
    gap: 15px;
  }
  
  .source-card {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--border-color);
    border-radius: 10px;
    padding: 15px;
    transition: all 0.3s ease;
  }
  
  .source-card:hover {
    border-color: var(--primary-color);
    transform: translateY(-2px);
  }
  
  .source-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }
  
  .source-type {
    background: var(--primary-color);
    color: white;
    padding: 4px 8px;
    border-radius: 12px;
    font-size: 12px;
    font-weight: 600;
  }
  
  .source-link {
    color: var(--primary-color);
    text-decoration: none;
    transition: color 0.3s ease;
  }
  
  .source-link:hover {
    color: var(--secondary-color);
  }
  
  .source-title {
    color: var(--text-primary);
    font-weight: 600;
    margin-bottom: 8px;
    line-height: 1.4;
  }
  
  .source-snippet {
    color: var(--text-secondary);
    font-size: 14px;
    line-height: 1.5;
    margin-bottom: 8px;
  }
  
  .source-authors {
    color: var(--text-muted);
    font-size: 12px;
    font-style: italic;
  }
  
  .insights-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  
  .insight-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px;
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
    border-left: 3px solid var(--warning-color);
  }
  
  .insight-item i {
    color: var(--warning-color);
    font-size: 16px;
  }
  
  .no-sources {
    text-align: center;
    padding: 40px;
    color: var(--text-muted);
  }
  
  .no-sources i {
    font-size: 48px;
    margin-bottom: 15px;
    color: var(--warning-color);
  }
`;

// Inject notification styles
const styleSheet = document.createElement('style');
styleSheet.textContent = notificationStyles;
document.head.appendChild(styleSheet);