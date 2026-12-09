-- LOCAL ONLY | Read-only catalog report. Run after 04 succeeds.
SELECT s.schema_name,
 (SELECT count(*) FROM pg_tables t WHERE t.schemaname=s.schema_name) AS tables,
 (SELECT count(*) FROM pg_tables t WHERE t.schemaname=s.schema_name AND t.rowsecurity) AS rls_tables,
 (SELECT count(*) FROM pg_views v WHERE v.schemaname=s.schema_name) AS views,
 (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=s.schema_name AND NOT t.tgisinternal) AS user_triggers,
 (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname=s.schema_name) AS functions
FROM (VALUES ('operational'),('automation'),('reporting'),('analytics')) AS s(schema_name) ORDER BY s.schema_name;
