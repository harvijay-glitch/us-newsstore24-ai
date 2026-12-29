# NewsFoxe

Express and MongoDB-backed U.S. news portal.

## Local development

```powershell
npm install
npm start
```

Open http://localhost:3000.

For a local read-only preview without MongoDB credentials, set
`LOCAL_NEWS_API_PROXY=true`. The local server then loads headlines from the
public NewsFoxe API; view-count tracking and local news imports are disabled.
This option is ignored when `NODE_ENV=production`.

## Environment variables

- `MONGO_URI`: MongoDB Atlas connection string
- `GNEWS_API_KEY`: GNews API key for the U.S. headlines feed
- `CRON_SECRET`: secret used to authenticate the scheduled import route
- `LOCAL_NEWS_API_PROXY`: use the public NewsFoxe API for local read-only preview
- `PORT`: optional local server port

## U.S. news feed

Vercel calls `/api/cron/import-us-news` once daily at 13:00 UTC. The importer
fetches U.S.-filtered English headlines for U.S. News, Politics, Business,
Technology, Sports, Health, Science, and Entertainment, up to ten per category
each UTC day. It stores source links, short descriptions, and HTTPS image URLs
when available. The page uses a labeled illustration if an image cannot be
loaded. For existing stories without one, the importer can use HTTPS image
metadata from supported publisher sites. If GNews includes source-country
metadata, explicitly non-U.S. sources are rejected; some responses omit that
metadata. MongoDB expires imported stories after seven days. The cron route
requires `CRON_SECRET`; the feed requires `GNEWS_API_KEY`.

## Public information and policy pages

The site publishes static pages at `/about.html`, `/editorial.html`,
`/contact.html`, `/privacy.html`, `/terms.html`, `/disclaimer.html`, and
`/cookies.html`. Policy text describes the current implementation and should
be reviewed by the site operator and qualified counsel before being treated as
legal advice.

The GNews free plan is for non-commercial use, has a 12-hour delay, and limits
each request to ten results. A public site that is monetized or used
commercially needs a suitable paid plan. `country=us` filters predominantly to
U.S.-based publishers; it cannot guarantee every reported event takes place
inside the United States.

The homepage also displays current conditions for four U.S. cities from
Open-Meteo and market index snapshots from Yahoo Finance. Weather data requires
Open-Meteo attribution and its free API is non-commercial; market quotes may be
delayed and are informational only.

Headline search runs in the browser against the loaded feed. The site does not
currently provide AI-generated answers or manual article publishing.
