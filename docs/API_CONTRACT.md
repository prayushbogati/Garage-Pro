# API Contract

## Base URL

Application routes use `/api/v1`. The public health route is `/health`.

## Success shape

Application responses use:

```json
{
  "data": {}
}
```

Lists use a later-phase pagination envelope with `data` and `meta`.

## Error shape

Errors use:

```json
{
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "Unexpected server error",
    "details": [],
    "requestId": "..."
  }
}
```

Every response carries `X-Request-Id`.
