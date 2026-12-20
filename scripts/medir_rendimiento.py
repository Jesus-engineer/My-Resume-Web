"""Mide el rendimiento de carga móvil (FCP, LCP, CLS y KB bloqueantes) en `/` y `/en/`.

Usa solo la biblioteca estándar de Python y Playwright (Chromium).

Uso (desde la raíz del repositorio):
    python scripts/medir_rendimiento.py
    python scripts/medir_rendimiento.py --runs 5 --json ruta/medida.json
    python scripts/medir_rendimiento.py --url https://jesus-engineer.github.io/My-Resume-Web/
"""

from __future__ import annotations

import argparse
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from statistics import median
from threading import Thread
from typing import Any

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ROUTES = ["/", "/en/"]

VIEWPORT = {"width": 390, "height": 844}
DPR = 3
CPU_RATE = 4
DOWNLOAD_BPS = int(1_600_000 / 8)  # 1,6 Mbps
UPLOAD_BPS = int(750_000 / 8)      # 750 kbps
LATENCY_MS = 150
WAIT_AFTER_LOAD_MS = 500

INIT_SCRIPT = """(() => {
  window.__perf = { lcp: null, cls: 0 };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__perf.lcp = entry.startTime;
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch (_) {}
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) {
          window.__perf.cls += entry.value;
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch (_) {}
})();"""

COLLECT_METRICS = """() => {
  const fcpEntry = performance.getEntriesByName('first-contentful-paint')[0];
  const fcp = fcpEntry ? fcpEntry.startTime : null;
  const lcp = window.__perf && window.__perf.lcp !== null ? window.__perf.lcp : null;
  const cls = window.__perf ? window.__perf.cls : 0;
  const blocking = performance.getEntriesByType('resource')
    .filter((entry) => entry.renderBlockingStatus === 'blocking')
    .map((entry) => ({
      name: entry.name,
      transferSize: entry.transferSize || 0,
      encodedBodySize: entry.encodedBodySize || 0,
      decodedBodySize: entry.decodedBodySize || 0,
    }));
  const blockingBytes = blocking.reduce((acc, item) => acc + item.transferSize, 0);
  return {
    fcp_ms: fcp,
    lcp_ms: lcp,
    cls,
    blocking_bytes: blockingBytes,
    blocking_kb: blockingBytes / 1024,
    blocking_resources: blocking,
  };
}"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args: Any) -> None:
        pass


@contextmanager
def local_site():
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))
    )
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}/"
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


@contextmanager
def target_base_url(url: str | None):
    if url:
        yield url.rstrip("/") + "/"
    else:
        with local_site() as local_url:
            yield local_url


def measure_route(browser, url: str, runs: int) -> dict[str, Any]:
    results: list[dict[str, Any]] = []
    for index in range(1, runs + 1):
        context = browser.new_context(
            viewport=VIEWPORT,
            device_scale_factor=DPR,
            is_mobile=True,
            has_touch=True,
        )
        try:
            page = context.new_page()
            cdp = context.new_cdp_session(page)
            cdp.send("Network.enable")
            cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": CPU_RATE})
            cdp.send(
                "Network.emulateNetworkConditions",
                {
                    "offline": False,
                    "latency": LATENCY_MS,
                    "downloadThroughput": DOWNLOAD_BPS,
                    "uploadThroughput": UPLOAD_BPS,
                },
            )
            page.add_init_script(INIT_SCRIPT)
            page.goto(url, wait_until="load", timeout=60_000)
            page.wait_for_timeout(WAIT_AFTER_LOAD_MS)
            raw = page.evaluate(COLLECT_METRICS)
            results.append(
                {
                    "run": index,
                    "fcp_ms": round(raw["fcp_ms"], 1) if raw["fcp_ms"] is not None else None,
                    "lcp_ms": round(raw["lcp_ms"], 1) if raw["lcp_ms"] is not None else None,
                    "cls": round(raw["cls"], 6),
                    "blocking_bytes": int(raw["blocking_bytes"]),
                    "blocking_kb": round(raw["blocking_kb"], 2),
                    "blocking_resources": raw["blocking_resources"],
                }
            )
        finally:
            context.close()

    fcp_vals = [r["fcp_ms"] for r in results if r["fcp_ms"] is not None]
    lcp_vals = [r["lcp_ms"] for r in results if r["lcp_ms"] is not None]
    cls_vals = [r["cls"] for r in results]
    kb_vals = [r["blocking_kb"] for r in results]

    med_fcp = round(median(fcp_vals), 1) if fcp_vals else None
    med_lcp = round(median(lcp_vals), 1) if lcp_vals else None
    med_cls = round(median(cls_vals), 6) if cls_vals else 0.0
    med_kb = round(median(kb_vals), 2) if kb_vals else 0.0

    return {
        "url": url,
        "runs": results,
        "median": {
            "fcp_ms": med_fcp,
            "fcp_s": round(med_fcp / 1000, 3) if med_fcp is not None else None,
            "lcp_ms": med_lcp,
            "lcp_s": round(med_lcp / 1000, 3) if med_lcp is not None else None,
            "cls": med_cls,
            "blocking_kb": med_kb,
        },
    }


def fmt_ms(value: float | None) -> str:
    if value is None:
        return "n/d"
    return f"{value:.0f} ms ({value / 1000:.2f} s)"


def print_report(data: dict[str, Any]) -> None:
    print(f"Origen: {data['source']}  |  Corridas: {data['config']['runs']}")
    print()
    print("Resumen (mediana por página):")
    header = f"{'Ruta':<8} {'FCP':<22} {'LCP':<22} {'CLS':<10} {'Bloqueante (KB)':>15}"
    print(header)
    print("-" * len(header))
    for route in ROUTES:
        med = data["pages"][route]["median"]
        print(
            f"{route:<8} {fmt_ms(med['fcp_ms']):<22} {fmt_ms(med['lcp_ms']):<22} "
            f"{med['cls']:<10.4f} {med['blocking_kb']:>15.2f}"
        )

    print()
    print("Detalle por corrida:")
    for route in ROUTES:
        print(f"\n[{route}] {data['pages'][route]['url']}")
        sub = f"  {'#':<3} {'FCP':<22} {'LCP':<22} {'CLS':<10} {'Bloqueante (KB)':>15}"
        print(sub)
        for run in data["pages"][route]["runs"]:
            print(
                f"  {run['run']:<3} {fmt_ms(run['fcp_ms']):<22} {fmt_ms(run['lcp_ms']):<22} "
                f"{run['cls']:<10.4f} {run['blocking_kb']:>15.2f}"
            )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Mide FCP, LCP, CLS y KB bloqueantes en móvil (390x844, DPR 3, CPU 4x, 4G lenta)."
    )
    parser.add_argument(
        "--url",
        default=None,
        help="URL base a medir (si se omite, levanta un servidor HTTP local en la raíz del repo).",
    )
    parser.add_argument(
        "--runs",
        type=int,
        default=5,
        help="Número de corridas por página (por defecto: 5).",
    )
    parser.add_argument(
        "--json",
        dest="json_path",
        type=Path,
        default=None,
        help="Ruta opcional para guardar los resultados completos en formato JSON.",
    )
    args = parser.parse_args()
    if args.runs < 1:
        parser.error("--runs debe ser al menos 1")

    with target_base_url(args.url) as base_url, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            browser_version = f"Chromium {browser.version}"
            pages: dict[str, Any] = {}
            for route in ROUTES:
                route_url = base_url if route == "/" else base_url + route.lstrip("/")
                pages[route] = measure_route(browser, route_url, args.runs)
        finally:
            browser.close()

    report = {
        "date": datetime.now(timezone(timedelta(hours=-5))).isoformat(timespec="seconds"),
        "timezone": "America/Bogota",
        "source": args.url if args.url else "local",
        "browser": browser_version,
        "config": {
            "viewport": VIEWPORT,
            "dpr": DPR,
            "cpu_throttling_rate": CPU_RATE,
            "download_throughput_bps": DOWNLOAD_BPS,
            "upload_throughput_bps": UPLOAD_BPS,
            "latency_ms": LATENCY_MS,
            "runs": args.runs,
            "wait_after_load_ms": WAIT_AFTER_LOAD_MS,
        },
        "pages": pages,
    }

    print_report(report)

    if args.json_path is not None:
        args.json_path.parent.mkdir(parents=True, exist_ok=True)
        args.json_path.write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        print(f"\nJSON guardado en: {args.json_path}")


if __name__ == "__main__":
    main()
