import express from "express";
import axios from "axios";
import dotenv from "dotenv";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { chromium } from "playwright";
import rateLimit from "axios-rate-limit";
import wiki from "wikijs";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

// Handle static frontend
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(__dirname, "public")));

// Rate limiting for external APIs
const http = rateLimit(axios.create(), { 
  maxRequests: 10, 
  perMilliseconds: 1000,
  maxRPS: 10
});

// -------------------------------
// 🔹 Advanced Web Scraper
// -------------------------------
class AdvancedWebScraper {
  constructor() {
    this.browser = null;
    this.sources = [];
  }

  async initialize() {
    this.browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu'
      ]
    });
  }

  async scrapeWikipedia(query) {
    try {
      // First try Wikipedia API (most reliable)
      const apiResults = await this.scrapeWikipediaAPI(query);
      if (apiResults.length > 0) {
        return apiResults;
      }

      // Fallback to web scraping
      const page = await this.browser.newPage();
      await page.setExtraHTTPHeaders({
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      });
      
      const truncatedQuery = query.length > 100 ? query.substring(0, 100) : query;
      const searchUrl = `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(truncatedQuery)}&title=Special%3ASearch&ns0=1`;
      
      await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 10000 });
      await page.waitForTimeout(2000);
      
      const results = await page.evaluate(() => {
        const selectors = [
          '.mw-search-result',
          '.searchresult',
          '.mw-search-results .mw-search-result'
        ];
        
        let items = [];
        for (const selector of selectors) {
          items = Array.from(document.querySelectorAll(selector));
          if (items.length > 0) break;
        }
        
        return items.slice(0, 5).map(item => {
          const titleEl = item.querySelector('a[href*="/wiki/"]') || item.querySelector('.mw-search-result-heading a');
          const title = titleEl?.textContent?.trim();
          const link = titleEl?.href;
          const snippet = item.querySelector('.searchresult')?.textContent?.trim() || 'Wikipedia article';
          return { title, link, snippet, source: 'Wikipedia' };
        }).filter(item => item.title && item.title.length < 200);
      });

      await page.close();
      return results;
    } catch (error) {
      console.error('Wikipedia scraping error:', error.message);
      return [];
    }
  }

  async scrapeWikipediaAPI(query) {
    try {
      const truncatedQuery = query.length > 100 ? query.substring(0, 100) : query;
      
      // Try Wikipedia search API
      const searchResponse = await http.get(`https://en.wikipedia.org/w/api.php?action=query&format=json&list=search&srsearch=${encodeURIComponent(truncatedQuery)}&srlimit=5`);
      
      if (searchResponse.data?.query?.search) {
        return searchResponse.data.query.search.map(item => ({
          title: item.title,
          link: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title)}`,
          snippet: this.cleanHtmlTags(item.snippet) || 'Wikipedia article',
          source: 'Wikipedia'
        }));
      }
    } catch (error) {
      console.log('Wikipedia API failed:', error.message);
    }
    return [];
  }

  cleanHtmlTags(text) {
    if (!text) return '';
    return text
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/&quot;/g, '"')
      .replace(/&#039;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();
  }

  async scrapeWithWikiJS(query) {
    try {
      const truncatedQuery = query.length > 100 ? query.substring(0, 100) : query;
      
      // Search for pages using WikiJS with proper parameters
      const searchResults = await wiki().search(truncatedQuery, 5);
      
      if (searchResults && searchResults.length > 0) {
        const results = [];
        
        for (const pageTitle of searchResults.slice(0, 5)) {
          try {
            const page = await wiki().page(pageTitle);
            const summary = await page.summary();
            const url = await page.url();
            
            results.push({
              title: pageTitle,
              link: url,
              snippet: summary.substring(0, 300) + (summary.length > 300 ? '...' : ''),
              source: 'Wikipedia (WikiJS)'
            });
          } catch (pageError) {
            console.log(`Failed to get page ${pageTitle}:`, pageError.message);
            // Still add the page with basic info
            results.push({
              title: pageTitle,
              link: `https://en.wikipedia.org/wiki/${encodeURIComponent(pageTitle)}`,
              snippet: 'Wikipedia article',
              source: 'Wikipedia (WikiJS)'
            });
          }
        }
        
        return results;
      }
    } catch (error) {
      console.log('WikiJS scraping failed:', error.message);
    }
    return [];
  }

  async scrapeGoogleScholar(query) {
    try {
      const page = await this.browser.newPage();
      await page.setExtraHTTPHeaders({
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      });
      
      await page.goto(`https://scholar.google.com/scholar?q=${encodeURIComponent(query)}`, { 
        waitUntil: 'domcontentloaded', 
        timeout: 10000 
      });

      await page.waitForTimeout(3000);

      const results = await page.evaluate(() => {
        const selectors = ['.gs_ri', '.gs_r', '[data-lid]'];
        
        let items = [];
        for (const selector of selectors) {
          items = Array.from(document.querySelectorAll(selector));
          if (items.length > 0) break;
        }
        
        return items.slice(0, 3).map(item => {
          const titleEl = item.querySelector('.gs_rt a') || item.querySelector('h3 a') || item.querySelector('a');
          const title = titleEl?.textContent?.trim();
          const link = titleEl?.href;
          const snippet = item.querySelector('.gs_rs')?.textContent?.trim() || 'Academic paper';
          const authors = item.querySelector('.gs_a')?.textContent?.trim();
          return { title, link, snippet, authors, source: 'Google Scholar' };
        }).filter(item => item.title && item.title.length < 200);
      });

      await page.close();
      return results;
    } catch (error) {
      console.error('Google Scholar scraping error:', error.message);
      return [];
    }
  }

  async scrapeNewsSources(query) {
    try {
      const page = await this.browser.newPage();
      await page.setExtraHTTPHeaders({
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      });
      
      // Use Google News
      const newsUrl = `https://news.google.com/search?q=${encodeURIComponent(query)}&hl=en&gl=US&ceid=US%3Aen`;
      await page.goto(newsUrl, { waitUntil: 'domcontentloaded', timeout: 10000 });
      await page.waitForTimeout(3000);
      
      const results = await page.evaluate(() => {
        const selectors = ['article[jslog]', '.JtKRv', '.xrnccd', 'article'];
        
        let items = [];
        for (const selector of selectors) {
          items = Array.from(document.querySelectorAll(selector));
          if (items.length > 0) break;
        }
        
        return items.slice(0, 5).map(item => {
          const titleEl = item.querySelector('h3 a') || item.querySelector('h4 a') || item.querySelector('a');
          const title = titleEl?.textContent?.trim();
          const link = titleEl?.href;
          const snippet = item.querySelector('p')?.textContent?.trim() || 'News article';
          return { title, link, snippet, source: 'Google News' };
        }).filter(item => item.title && item.title.length < 200);
      });

      await page.close();
      return results;
    } catch (error) {
      console.error('News scraping error:', error.message);
      return [];
    }
  }

  async scrapeAllSources(query) {
    if (!this.browser) {
      await this.initialize();
    }

    // Try multiple approaches in parallel, including WikiJS
    const [wikipediaResults, wikijsResults, scholarResults, newsResults, apiResults] = await Promise.allSettled([
      this.scrapeWikipedia(query),
      this.scrapeWithWikiJS(query),
      this.scrapeGoogleScholar(query),
      this.scrapeNewsSources(query),
      this.scrapeAPIFallback(query)
    ]);

    let allResults = [
      ...(wikipediaResults.status === 'fulfilled' ? wikipediaResults.value : []),
      ...(wikijsResults.status === 'fulfilled' ? wikijsResults.value : []),
      ...(scholarResults.status === 'fulfilled' ? scholarResults.value : []),
      ...(newsResults.status === 'fulfilled' ? newsResults.value : []),
      ...(apiResults.status === 'fulfilled' ? apiResults.value : [])
    ];

    // Remove duplicates based on title
    const uniqueResults = allResults.filter((result, index, self) => 
      index === self.findIndex(r => r.title === result.title)
    );

    return uniqueResults;
  }

  async scrapeAPIFallback(query) {
    const fallbackResults = [];
    const truncatedQuery = query.length > 100 ? query.substring(0, 100) : query;

    try {
      // Try WikiJS as primary fallback
      const wikijsResults = await this.scrapeWithWikiJS(query);
      if (wikijsResults.length > 0) {
        fallbackResults.push(...wikijsResults);
      }
    } catch (error) {
      console.log('WikiJS fallback failed:', error.message);
    }

    try {
      // DuckDuckGo Instant Answer API
      const ddgResponse = await http.get(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`);
      if (ddgResponse.data?.Abstract) {
        fallbackResults.push({
          title: ddgResponse.data.Heading || `Information about ${truncatedQuery}`,
          link: ddgResponse.data.AbstractURL || `https://duckduckgo.com/?q=${encodeURIComponent(query)}`,
          snippet: ddgResponse.data.Abstract,
          source: 'DuckDuckGo'
        });
      }
    } catch (error) {
      console.log('DuckDuckGo API failed:', error.message);
    }

    try {
      // Reddit API for discussions
      const redditResponse = await http.get(`https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&limit=3&sort=relevance`);
      if (redditResponse.data?.data?.children) {
        const redditResults = redditResponse.data.data.children.map(post => ({
          title: post.data.title,
          link: `https://reddit.com${post.data.permalink}`,
          snippet: post.data.selftext?.substring(0, 200) || 'Reddit discussion',
          source: 'Reddit'
        }));
        fallbackResults.push(...redditResults);
      }
    } catch (error) {
      console.log('Reddit API failed:', error.message);
    }

    try {
      // Stack Overflow API for technical content
      const soResponse = await http.get(`https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(query)}&site=stackoverflow&pagesize=3`);
      if (soResponse.data?.items) {
        const soResults = soResponse.data.items.map(item => ({
          title: item.title,
          link: item.link,
          snippet: item.excerpt || 'Stack Overflow question',
          source: 'Stack Overflow'
        }));
        fallbackResults.push(...soResults);
      }
    } catch (error) {
      console.log('Stack Overflow API failed:', error.message);
    }

    try {
      // GitHub API for code repositories
      const githubResponse = await http.get(`https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=3`);
      if (githubResponse.data?.items) {
        const githubResults = githubResponse.data.items.map(repo => ({
          title: repo.name,
          link: repo.html_url,
          snippet: repo.description || 'GitHub repository',
          source: 'GitHub',
          stars: repo.stargazers_count
        }));
        fallbackResults.push(...githubResults);
      }
    } catch (error) {
      console.log('GitHub API failed:', error.message);
    }

    try {
      // Hacker News API
      const hnResponse = await http.get(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=3`);
      if (hnResponse.data?.hits) {
        const hnResults = hnResponse.data.hits.map(item => ({
          title: item.title,
          link: item.url || `https://news.ycombinator.com/item?id=${item.objectID}`,
          snippet: item.comment_text?.substring(0, 200) || 'Hacker News discussion',
          source: 'Hacker News',
          points: item.points
        }));
        fallbackResults.push(...hnResults);
      }
    } catch (error) {
      console.log('Hacker News API failed:', error.message);
    }

    try {
      // Dev.to API for developer articles
      const devtoResponse = await http.get(`https://dev.to/api/articles?tag=${encodeURIComponent(query)}&per_page=3`);
      if (devtoResponse.data && devtoResponse.data.length > 0) {
        const devtoResults = devtoResponse.data.map(article => ({
          title: article.title,
          link: article.url,
          snippet: article.description || 'Dev.to article',
          source: 'Dev.to',
          reactions: article.public_reactions_count
        }));
        fallbackResults.push(...devtoResults);
      }
    } catch (error) {
      console.log('Dev.to API failed:', error.message);
    }

    try {
      // NewsAPI for news articles
      const newsResponse = await http.get(`https://newsapi.org/v2/everything?q=${encodeURIComponent(query)}&apiKey=demo&pageSize=3`);
      if (newsResponse.data?.articles) {
        const newsResults = newsResponse.data.articles.map(article => ({
          title: article.title,
          link: article.url,
          snippet: article.description || 'News article',
          source: 'News API',
          publishedAt: article.publishedAt
        }));
        fallbackResults.push(...newsResults);
      }
    } catch (error) {
      console.log('News API failed:', error.message);
    }

    try {
      // ArXiv API for academic papers (simplified)
      const arxivResponse = await http.get(`http://export.arxiv.org/api/query?search_query=${encodeURIComponent(query)}&start=0&max_results=3&sortBy=relevance&sortOrder=descending`);
      if (arxivResponse.data && arxivResponse.data.includes('<entry>')) {
        // Simple regex extraction for ArXiv data
        const titleMatches = arxivResponse.data.match(/<title>(.*?)<\/title>/g);
        const idMatches = arxivResponse.data.match(/<id>(.*?)<\/id>/g);
        const summaryMatches = arxivResponse.data.match(/<summary>(.*?)<\/summary>/g);
        
        const arxivResults = [];
        for (let i = 0; i < Math.min(3, titleMatches?.length || 0); i++) {
          const title = titleMatches[i]?.replace(/<\/?title>/g, '') || 'ArXiv paper';
          const link = idMatches[i]?.replace(/<\/?id>/g, '') || '#';
          const summary = summaryMatches[i]?.replace(/<\/?summary>/g, '') || 'Academic paper';
          
          arxivResults.push({
            title: title,
            link: link,
            snippet: summary.substring(0, 200),
            source: 'ArXiv'
          });
        }
        fallbackResults.push(...arxivResults);
      }
    } catch (error) {
      console.log('ArXiv API failed:', error.message);
    }

    // Always add a Google search fallback
    if (fallbackResults.length === 0) {
      fallbackResults.push({
        title: `Search results for "${truncatedQuery}"`,
        link: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
        snippet: 'Use Google search to find more information about this topic',
        source: 'Google Search'
      });
    }

    return fallbackResults;
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
    }
  }
}

// -------------------------------
// 🔹 Enhanced Gemini AI Analysis
// -------------------------------
async function analyzeWithGemini(fragment, scrapedData) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY not found in environment variables");
    return "Error: Gemini API key not configured. Please set GEMINI_API_KEY in your environment.";
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`;
  const headers = {
    "Content-Type": "application/json",
  };

  // Create comprehensive context from scraped data
  const contextData = scrapedData.map(item => 
    `Source: ${item.source}\nTitle: ${item.title}\nContent: ${item.snippet}\nURL: ${item.link}\n`
  ).join('\n---\n');

  const enhancedPrompt = `
You are an expert AI analyst specializing in text reconstruction and contextual analysis. Your task is to provide a comprehensive, industry-level analysis of the following fragmented text.

ORIGINAL FRAGMENTED TEXT:
"${fragment}"

CONTEXTUAL DATA FROM MULTIPLE SOURCES:
${contextData}

Please provide a detailed analysis in the following structure:

## 🧩 ORIGINAL FRAGMENT ANALYSIS
- Identify the type of text (scientific, historical, technical, literary, etc.)
- Analyze the fragmentation patterns
- Assess the completeness level (0-100%)

## 💡 INTELLIGENT RECONSTRUCTION
- Provide a complete, coherent reconstruction of the text
- Maintain the original intent and style
- Fill in logical gaps based on context
- Ensure grammatical and syntactical correctness

## 🔍 CONTEXTUAL ENHANCEMENT
- Explain how the scraped data informed your reconstruction
- Identify key themes and concepts
- Provide additional relevant information
- Suggest related topics for further research

## 📊 CONFIDENCE ASSESSMENT
- Rate your confidence in the reconstruction (0-100%)
- Identify areas of uncertainty
- Suggest what additional information would improve accuracy

## 🎯 KEY INSIGHTS
- Extract 3-5 key insights from the analysis
- Highlight important connections to broader topics
- Provide actionable recommendations

## 📚 SOURCE CREDIBILITY
- Evaluate the reliability of each source
- Cross-reference information across sources
- Identify any conflicting information

Make your response comprehensive, professional, and insightful. Use markdown formatting for better readability.
`;

  const body = {
    contents: [
      {
        role: "user",
        parts: [{ text: enhancedPrompt }],
      },
    ],
    generationConfig: {
      temperature: 0.7,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 4096,
    }
  };

  try {
    const response = await axios.post(endpoint, body, { headers });
    return response.data?.candidates?.[0]?.content?.parts?.[0]?.text || "No analysis available.";
  } catch (error) {
    console.error("Gemini API Error:", error.response?.data || error.message);
    return "Error while analyzing text with AI.";
  }
}

// -------------------------------
// 🔹 Main API Route
// -------------------------------
app.post("/api/reconstruct", async (req, res) => {
  const { fragment } = req.body;
  if (!fragment) return res.status(400).json({ error: "No text provided." });

  const scraper = new AdvancedWebScraper();
  const startTime = Date.now();
  
  try {
    // Start scraping in parallel with analysis
    const scrapingPromise = scraper.scrapeAllSources(fragment);
    
    // Get basic analysis first
    const basicAnalysis = await analyzeWithGemini(fragment, []);
    
    // Wait for scraping to complete
    const scrapedData = await scrapingPromise;
    
    // Get enhanced analysis with scraped data
    const enhancedAnalysis = await analyzeWithGemini(fragment, scrapedData);
    
    // Close browser
    await scraper.close();

    const processingTime = Date.now() - startTime;

    // Generate advanced metadata
    const sourceTypes = [...new Set(scrapedData.map(s => s.source))];
    const reliabilityScore = calculateOverallReliability(scrapedData);
    const diversityScore = Math.min(sourceTypes.length * 15, 100);

    res.json({
      original: fragment,
      analysis: enhancedAnalysis,
      sources: scrapedData,
      metadata: {
        totalSources: scrapedData.length,
        sourceTypes: sourceTypes,
        processingTime: processingTime,
        reliabilityScore: reliabilityScore,
        diversityScore: diversityScore,
        timestamp: new Date().toISOString(),
        version: "2.0.0"
      }
    });
  } catch (error) {
    console.error("Processing Error:", error.message);
    await scraper.close();
    res.status(500).json({ error: "Internal Server Error." });
  }
});

// -------------------------------
// 🔹 Real-time Streaming Route
// -------------------------------
app.post("/api/reconstruct/stream", async (req, res) => {
  const { fragment } = req.body;
  if (!fragment) return res.status(400).json({ error: "No text provided." });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*'
  });

  const scraper = new AdvancedWebScraper();
  
  try {
    // Send initial status
    res.write(`data: ${JSON.stringify({ type: 'status', message: 'Initializing AI analysis...' })}\n\n`);
    
    // Start basic analysis
    res.write(`data: ${JSON.stringify({ type: 'status', message: 'Running AI analysis...' })}\n\n`);
    const basicAnalysis = await analyzeWithGemini(fragment, []);
    
    // Send basic analysis
    res.write(`data: ${JSON.stringify({ type: 'analysis', data: basicAnalysis })}\n\n`);
    
    // Start scraping
    res.write(`data: ${JSON.stringify({ type: 'status', message: 'Scraping intelligence sources...' })}\n\n`);
    const scrapedData = await scraper.scrapeAllSources(fragment);
    
    // Send sources as they come
    scrapedData.forEach((source, index) => {
      res.write(`data: ${JSON.stringify({ type: 'source', data: source, index: index + 1, total: scrapedData.length })}\n\n`);
    });
    
    // Final enhanced analysis
    res.write(`data: ${JSON.stringify({ type: 'status', message: 'Generating final analysis...' })}\n\n`);
    const enhancedAnalysis = await analyzeWithGemini(fragment, scrapedData);
    
    // Send final result
    res.write(`data: ${JSON.stringify({ 
      type: 'complete', 
      data: {
        original: fragment,
        analysis: enhancedAnalysis,
        sources: scrapedData,
        metadata: {
          totalSources: scrapedData.length,
          sourceTypes: [...new Set(scrapedData.map(s => s.source))],
          timestamp: new Date().toISOString()
        }
      }
    })}\n\n`);
    
    await scraper.close();
    res.end();
  } catch (error) {
    console.error("Streaming Error:", error.message);
    res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
    await scraper.close();
    res.end();
  }
});

// Helper function for reliability calculation
function calculateOverallReliability(sources) {
  const reliabilityMap = {
    'Wikipedia': 90,
    'ArXiv': 95,
    'Stack Overflow': 85,
    'GitHub': 80,
    'Reddit': 60,
    'Hacker News': 75,
    'Dev.to': 75,
    'News API': 80,
    'DuckDuckGo': 80,
    'Google Scholar': 90
  };
  
  if (!sources || sources.length === 0) return 0;
  
  const avgScore = Math.round(
    sources.reduce((sum, source) => sum + (reliabilityMap[source.source] || 50), 0) / sources.length
  );
  
  return avgScore;
}

// -------------------------------
// 🔹 Health Check Route
// -------------------------------
app.get("/api/health", (req, res) => {
  res.json({ 
    status: "healthy", 
    timestamp: new Date().toISOString(),
    version: "2.0.0"
  });
});

// -------------------------------
// 🔹 Start Server
// -------------------------------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Advanced AI Text Reconstruction Server running on http://localhost:${PORT}`);
  console.log(`📊 Features: Web Scraping, Multi-Source Analysis, Industry-Level AI`);
});