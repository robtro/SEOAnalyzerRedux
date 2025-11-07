# Quick Start Guide

## You're Almost Ready!

Your SEO Analyzer web app is set up and the development server is running at:
**http://localhost:3000**

## Final Step: Add Your OpenAI API Key

Before you can use the app, you need to add your OpenAI API key:

1. Open `.env.local` in this directory
2. Replace `your_openai_key_here` with your actual OpenAI API key
3. Get your key from: https://platform.openai.com/api-keys

Your `.env.local` file should look like:
```
SERPAPI_KEY=f44bd0e8e34fabb13b70c8f5cf30e15a3c0e1fa900fabdbd226bb016dd4a714b
FIRECRAWL_API_KEY=fc-acc3832bdd074ddaacc9f1b5e2f2be68
OPENAI_API_KEY=sk-proj-abc123...  # Your actual key here
```

## Using the App

1. **Open Browser**: Go to http://localhost:3000
2. **Enter Keywords**: Type one or more keywords (separate with commas)
3. **Click Analyze**: Watch the real-time progress updates
4. **View Results**: See the AI-generated SEO report with related searches and questions
5. **Download**: Click "Download Report" to save as markdown

## Example Queries

Try these to test the app:
- Single keyword: `best coffee makers`
- Multiple keywords: `best coffee makers, espresso machine reviews, drip coffee maker guide`

## Features You'll See

- **Real-time Progress**: Watch each step as it happens
- **Related Searches**: Left sidebar shows what else people search for
- **People Also Ask**: Common questions from Google
- **AI Report**: Comprehensive SEO content brief including:
  - Search intent analysis
  - Content format recommendations
  - Key topics and themes
  - Recommended content outline
  - Competitive gaps and opportunities
- **Cross-Query Analysis**: When analyzing multiple keywords, get insights across all queries
- **Download**: Export your analysis as markdown

## Stopping the Server

When you're done:
```bash
# Press Ctrl+C in the terminal where the server is running
```

## Restarting

To start the server again:
```bash
npm run dev
```

## Troubleshooting

### Missing OpenAI Key Error
If you see "Missing required API keys", make sure you've added your OpenAI key to `.env.local`

### Port Already in Use
If port 3000 is taken, Next.js will automatically use port 3001, 3002, etc.

### API Rate Limits
- **SerpAPI**: 100 free searches/month
- **Firecrawl**: 500 free credits/month (each URL = 1 credit)
- **OpenAI**: Pay-as-you-go, ~$0.01-0.05 per report using GPT-4o-mini

## Need Help?

Check the full README.md for detailed documentation.
