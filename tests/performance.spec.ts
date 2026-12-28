import { test, expect } from '@playwright/test';

const THRESHOLDS = {
  lcp: 2500,
  cls: 0.1,
  ttfb: 800,
  fcp: 1800,
  domInteractive: 3000,
};

const LATE_LAYOUT_SHIFT_WINDOW_MS = 1500;
const BUFFERED_ENTRIES_FLUSH_MS = 500;

test.describe('Performance / Speed Score', () => {
  test('TTFB and FCP are within budget', async ({ page }) => {
    await page.goto('/');

    const metrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return {
        ttfb: nav.responseStart - nav.requestStart,
        fcp: fcp ? fcp.startTime : null,
        domInteractive: nav.domInteractive,
      };
    });

    console.log('TTFB:', metrics.ttfb.toFixed(0), 'ms');
    console.log('FCP:', metrics.fcp?.toFixed(0) ?? 'n/a', 'ms');
    console.log('DOM Interactive:', metrics.domInteractive.toFixed(0), 'ms');

    expect(metrics.ttfb).toBeLessThan(THRESHOLDS.ttfb);
    if (metrics.fcp !== null) {
      expect(metrics.fcp).toBeLessThan(THRESHOLDS.fcp);
    }
    expect(metrics.domInteractive).toBeLessThan(THRESHOLDS.domInteractive);
  });

  test('LCP is within budget', async ({ page }) => {
    await page.goto('/');

    const lcp = await page.evaluate(
      (flushMs) =>
        new Promise<number>((resolve) => {
          let value = 0;
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              value = entry.startTime;
            }
          });
          observer.observe({ type: 'largest-contentful-paint', buffered: true });
          setTimeout(() => {
            observer.disconnect();
            resolve(value);
          }, flushMs);
        }),
      BUFFERED_ENTRIES_FLUSH_MS,
    );

    console.log('LCP:', lcp.toFixed(0), 'ms');
    expect(lcp).toBeLessThan(THRESHOLDS.lcp);
  });

  test('CLS is within budget', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(LATE_LAYOUT_SHIFT_WINDOW_MS);

    const cls = await page.evaluate(
      (flushMs) =>
        new Promise<number>((resolve) => {
          let value = 0;
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              value += (entry as PerformanceEntry & { value: number }).value;
            }
          });
          observer.observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => {
            observer.disconnect();
            resolve(value);
          }, flushMs);
        }),
      BUFFERED_ENTRIES_FLUSH_MS,
    );

    console.log('CLS:', cls.toFixed(4));
    expect(cls).toBeLessThan(THRESHOLDS.cls);
  });

  test('page has no render-blocking resources', async ({ page }) => {
    await page.goto('/');

    const renderBlockingCount = await page.evaluate(() => {
      const resources = performance.getEntriesByType('resource') as (PerformanceResourceTiming & {
        renderBlockingStatus: 'blocking' | 'non-blocking';
      })[];
      return resources.filter(
        (r) =>
          r.renderBlockingStatus === 'blocking' &&
          !r.name.includes('favicon'),
      ).length;
    });

    console.log('Render-blocking resources:', renderBlockingCount);
    expect(renderBlockingCount).toBe(0);
  });

  test('total page weight is under 500 KB', async ({ page }) => {
    let totalBytes = 0;

    page.on('response', async (response) => {
      const headers = response.headers();
      const contentLength = headers['content-length'];
      if (contentLength) {
        totalBytes += parseInt(contentLength, 10);
      }
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const totalKb = totalBytes / 1024;
    console.log('Total page weight:', totalKb.toFixed(1), 'KB');
    expect(totalKb).toBeLessThan(500);
  });
});
