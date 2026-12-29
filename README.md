# US NewsStore24

Express and MongoDB-backed American news portal.

## Local development

```powershell
npm install
npm start
```

Open http://localhost:3000.

## Environment variables

- `MONGO_URI`: MongoDB Atlas connection string
- `GNEWS_API_KEY`: GNews API key for the U.S. headlines feed
- `CRON_SECRET`: secret used to authenticate the scheduled import route
- `GEMINI_API_KEY`: optional Gemini API key
- `PORT`: optional local server port

## U.S. news feed

Vercel calls `/api/cron/import-us-news` once daily at 13:00 UTC. The importer
accepts up to five English national headlines returned by GNews's U.S. country
filter each UTC day and stores their source link, short description, and HTTPS
image URL when available. The page uses a labeled illustration if an image
cannot be loaded. For existing stories without one, the importer can use HTTPS
image metadata from supported publisher sites. If GNews includes
source-country metadata, explicitly non-U.S. sources are rejected; some
responses omit that metadata. MongoDB expires imported stories after seven
days. The cron route requires `CRON_SECRET`; the feed requires `GNEWS_API_KEY`.

The GNews free plan is for non-commercial use, has a 12-hour delay, and limits
each request to ten results. A public site that is monetized or used
commercially needs a suitable paid plan. `country=us` filters predominantly to
U.S.-based publishers; it cannot guarantee every reported event takes place
inside the United States.
