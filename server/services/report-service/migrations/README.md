report-service owns no tables: it only reads from the shared database and from other services over internal RPC, so it has no migrations.
