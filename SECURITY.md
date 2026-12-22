# Security Policy

We take security seriously and appreciate responsible disclosures.

## Supported Versions

The `master` branch is supported. Please ensure you test against the latest commit or release.

## Reporting a Vulnerability

- Report privately through GitHub: **Security → Report a vulnerability** on this repository
  (https://github.com/JosephHeffron/catholic_daily_hub/security/advisories/new). Please don't open a public issue.
- Include: steps to reproduce, affected versions/commits, environment details, and any proof-of-concept.
- Please allow us time to assess and remediate before public disclosure.

## Scope Notes

- This app avoids republishing restricted texts and follows a link-only policy when sources are restricted.
- API endpoints (`/api/*`) are rate limited per IP when `RATE_LIMIT` is configured (in-memory, per instance).
- Dependencies are kept current by Dependabot, and CI fails on any high or critical `npm audit` finding in production dependencies.

## Hall of Thanks

We thank all researchers who help keep Catholic Daily Hub secure.
