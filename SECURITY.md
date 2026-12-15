# Security policy

Report vulnerabilities privately to **shubham.meghani.work@gmail.com**. Do not include private credentials or personal data.

This is a local, single-user work-sample application. It has no user authentication or per-user data isolation and must not be exposed as a multi-user public service without a security redesign.

The API enforces a byte-based request body limit, validates JSON payloads, checks job IDs against the sample catalog, and writes saved IDs through a temporary file followed by atomic rename. Preserve these protections and do not commit private job data.
