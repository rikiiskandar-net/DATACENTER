# Analytics Time Window

The Overview page computes its rolling 24-hour audit window through a server-only helper. This keeps request-time clock access outside the React component render body while preserving a fresh time window for each server request.
