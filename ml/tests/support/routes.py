"""Every route path an app serves, for the checks on registered endpoints."""

from __future__ import annotations

from typing import Any

from fastapi import FastAPI


def all_route_paths(app: FastAPI) -> list[str]:
    """Paths from the OpenAPI schema and from the route tree itself.

    FastAPI 0.165.0 keeps an included router as one entry in app.routes
    (_IncludedRouter) whose own routes sit under original_router, so the
    tree is walked through that attribute as well. Paths found there lack
    the include prefix; a check on words in the path still sees them. The
    OpenAPI schema gives full paths, but leaves out routes with
    include_in_schema=False, which the tree walk finds.
    """
    paths: list[str] = list(app.openapi().get("paths", {}))

    def walk(routes: list[Any]) -> None:
        for route in routes:
            path = getattr(route, "path", None)
            if isinstance(path, str):
                paths.append(path)
            inner = getattr(route, "original_router", None)
            if inner is not None:
                walk(list(inner.routes))
            elif hasattr(route, "routes"):
                walk(list(route.routes))

    walk(list(app.routes))
    return paths
