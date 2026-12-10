# workers (Phase 3)

Celery workers (Redis as broker, job status in Postgres) that run lifecycle stages from `ml-engine` as background jobs.
Each job carries tenant context and reads/writes only that tenant's S3 prefix. The UI shows waiting / running / done / failed.
