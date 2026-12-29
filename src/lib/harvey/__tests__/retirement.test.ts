import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const host = ['api', 'harvey', 'ai'].join('.');
const endpoint = ['HARVEY', 'ENDPOINT'].join('_');
const retired = new RegExp([
  host.replaceAll('.', '\\.'),
  endpoint,
  ['HARVEY', '(?:API_URL|BASE_URL|FEATURE_FLAG|FF_)'].join('_'),
  ['dd', 'harvey', 'invoke'].join('-'),
  '/' + ['dd', '(?:workflow-|tool-|skill-|report-generate)'].join('-'),
].join('|'), 'i');

function files(dir = '.'): string[] {
  const paths: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const name = entry.name;
    const path = join(dir, name);
    if (/ipn|tch2|cookie|browser.profile|^auth\.json$/i.test(name)) continue;
    if (name.startsWith('.') && name !== '.env.example') continue;
    if (entry.isDirectory()) {
      if (['node_modules', 'coverage', 'dist', 'build', 'playwright-report', 'test-results'].includes(name)) continue;
      if (path !== join('supabase', 'migrations')) paths.push(...files(path));
    } else if (entry.isFile() && name !== 'package-lock.json' &&
      (name === '.env.example' || /\.(?:[cm]?[jt]sx?|jsonc?|ya?ml|toml|sql|py|sh|bash|html|vue|svelte|go|rb|php|rs|java|xml|conf|ini)$/i.test(name))) {
      paths.push(path);
    }
  }
  return paths;
}

it('detects direct calls, subdomains, workflow URLs and configured endpoints in memory', () => {
  for (const source of [
    `fetch("https://${host}/v1")`,
    JSON.stringify({ url: `https://eu.${host}/completion` }),
    `https://internal.us.${host.toUpperCase()}:443/history`,
    `process.env.${endpoint}_V1`,
    `$env.${endpoint}_HISTORY`,
    `Deno.env.get("${endpoint}_V1")`,
    `${endpoint}_HISTORY=https://example.invalid`,
    ['https://example.invalid/dd', 'skill', 'executor'].join('-'),
  ]) expect(retired.test(source)).toBe(true);
  expect(retired.test('Harvey AI — harvey_response')).toBe(false);
});

it('keeps provider endpoints out of code, functions, workflows and configuration', () => {
  const paths = files();
  expect(paths).toContain('.env.example');
  expect(paths).toContain(join('n8n', 'dd_skill_executor.workflow.json'));
  expect(paths).toContain(join('src', 'lib', 'harvey', 'gateway.ts'));
  expect(paths.filter(path => retired.test(readFileSync(path, 'utf8')))).toEqual([]);
});

it('keeps retired workflows inactive with a terminal error and valid connections', () => {
  for (const name of ['harvey_adapter', 'report_generate', 'skill_executor', 'societario_report',
    'tool_generic', 'tool_ip_report', 'ingest_pipeline']) {
    const raw = readFileSync(`n8n/dd_${name}.workflow.json`, 'utf8');
    const flow = JSON.parse(raw);
    expect(flow.active).toBe(false);
    expect(raw).toContain('no disponible');
    if (name === 'harvey_adapter') continue;
    if (name === 'ingest_pipeline') expect(raw).not.toContain('dd-skill-executor');
    const names = flow.nodes.map((node: { name: string }) => node.name);
    const failure = flow.nodes.find((node: { parameters: { options?: { responseCode?: number } } }) =>
      node.parameters.options?.responseCode === 503);
    expect(failure.type).toBe('n8n-nodes-base.respondToWebhook');
    expect(JSON.parse(failure.parameters.responseBody)).toMatchObject({ success: false });
    expect(flow.connections[failure.name]).toBeUndefined();
    const reached = new Set<string>([names[0]]);
    reached.forEach(source => {
      for (const target of flow.connections[source]?.main.flat() ?? []) reached.add(target.node);
    });
    expect(Array.from(reached).sort()).toEqual(names.sort());
  }
});
