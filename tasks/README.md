# Autonomous Blog - Automated Tasks

## Scheduled Jobs

### Daily Ingestion (06:00 UTC)
- Fetch all active RSS/Reddit/HN feeds
- Process and deduplicate trending topics
- Score potential topics

### Hourly Generation (**:00 hourly)
- Pull PENDING topics with highest scores
- Generate articles via LLM
- Inject affiliate links
- Queue for review

### Weekly Maintenance (Sunday 03:00 UTC)
- Rotate expired affiliate products
- Archive low-performing articles
- Prune old error logs

### Metrics Collection
- Track token usage per article
- Monitor SEO scores
- Record affiliate click-through rates