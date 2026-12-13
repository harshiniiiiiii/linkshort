const targetUrl = process.env.TARGET_URL;
const requestCount = Math.min(20_000, Math.max(1, Number(process.env.REQUESTS) || 300));
const concurrency = Math.min(200, Math.max(1, Number(process.env.CONCURRENCY) || 20));

if (!targetUrl) {
  console.error('Set TARGET_URL to a short-link URL, e.g. http://localhost:8080/r/demo-link');
  process.exit(1);
}

try {
  const parsed = new URL(targetUrl);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Only http and https URLs are supported.');
} catch (error) {
  console.error(`Invalid TARGET_URL: ${error.message}`);
  process.exit(1);
}

const latencies = [];
let nextRequest = 0;
let failures = 0;
let redirects = 0;
const startedAt = performance.now();

async function worker() {
  while (true) {
    const requestId = nextRequest++;
    if (requestId >= requestCount) return;

    const requestStarted = performance.now();
    try {
      const response = await fetch(targetUrl, {
        redirect: 'manual',
        signal: AbortSignal.timeout(15_000),
        headers: { 'user-agent': 'LinkShortPro-Benchmark/1.0' },
      });
      latencies.push(performance.now() - requestStarted);
      if (response.status >= 200 && response.status < 400) redirects += 1;
      else failures += 1;
      // Consume any small response body before reusing the connection.
      await response.arrayBuffer();
    } catch (error) {
      latencies.push(performance.now() - requestStarted);
      failures += 1;
      process.stderr.write(`Request ${requestId + 1} failed: ${error.message}\n`);
    }
  }
}

await Promise.all(Array.from({ length: Math.min(concurrency, requestCount) }, () => worker()));
const elapsedMs = performance.now() - startedAt;
latencies.sort((a, b) => a - b);
const percentile = (p) => latencies[Math.min(latencies.length - 1, Math.ceil((p / 100) * latencies.length) - 1)] || 0;
const completed = latencies.length;

console.log('\nLinkShort Pro redirect benchmark');
console.log('--------------------------------');
console.log(`Target:          ${targetUrl}`);
console.log(`Requests:        ${completed}`);
console.log(`Concurrency:     ${concurrency}`);
console.log(`Successful:      ${redirects}`);
console.log(`Failed:          ${failures}`);
console.log(`Elapsed:         ${(elapsedMs / 1000).toFixed(2)} s`);
console.log(`Throughput:      ${(completed / (elapsedMs / 1000)).toFixed(2)} req/s`);
console.log(`Average latency: ${(latencies.reduce((sum, value) => sum + value, 0) / Math.max(1, completed)).toFixed(2)} ms`);
console.log(`p50 latency:     ${percentile(50).toFixed(2)} ms`);
console.log(`p95 latency:     ${percentile(95).toFixed(2)} ms`);
console.log(`p99 latency:     ${percentile(99).toFixed(2)} ms`);
console.log('\nRun once with Redis enabled, then again with Redis disabled to compare.');

if (failures > 0) process.exitCode = 1;
