import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as harvey } from '@/app/api/harvey/route';
import { POST as completion } from '@/app/api/gateway/completion/route';
import { GET as history } from '@/app/api/observability/history/route';
import { POST as sync } from '@/app/api/observability/sync/route';
import { POST as upload, GET as vaultHistory } from '@/app/api/vdr/vault/sync/route';
import { POST as rag } from '@/app/api/vdr/rag/query/route';
import { POST as ip } from '@/app/api/ip/report/route';
import { POST as company } from '@/app/api/societario/report/route';
import { POST as reports } from '@/app/api/reports/generate/route';
import { POST as tool } from '@/app/api/tools/execute/route';
import { runWorkflowInstance } from '@/lib/workflows/instance-runner';
import { runConcludePhase } from '@/lib/worker/conclude-phase';
import { executeWorkflow } from '@/lib/workflows/engine';
import { generateFindingSummary } from '@/lib/findings/summary-generator';
import { classifyDocument } from '@/lib/worker/document-classifier';
import { extractDocumentFacts } from '@/lib/worker/fact-extractor';
import { generateReport, buildEvidencePack } from '@/lib/reporting/report-engine';
import { REPORT_TEMPLATES } from '@/lib/reporting/templates';

const { permission, from, template, search } = vi.hoisted(() => ({
  permission: vi.fn(), from: vi.fn(), template: vi.fn(), search: vi.fn(),
}));
vi.mock('@/lib/auth/require-permission', () => ({ requirePermission: permission }));
vi.mock('@/lib/supabase-admin', () => ({ supabaseAdmin: { from, rpc: vi.fn(() => ({ data: 'area' })) } }));
vi.mock('@/lib/findings/findings-service', () => ({ persistFindings: vi.fn() }));
vi.mock('@/lib/reporting/report-generator', () => ({ generateWorkflowReport: vi.fn() }));
vi.mock('@/lib/war-room/notifications', () => ({ emitWarRoomNotification: vi.fn() }));
vi.mock('@/lib/workflows/template-loader', () => ({ loadWorkflowTemplate: template }));
vi.mock('@/lib/vdr/semantic-search', () => ({ semanticSearch: search }));

const network = vi.fn(() => { throw new Error('Unexpected network request'); });
const write = vi.fn(() => { throw new Error('Unexpected write'); });
const rows: Record<string, unknown> = {};
const body = {
  project_id: 'p', process_id: 'process', prompt: 'test', request_id: 'request',
  template_type: 'societario_standard', tool_slug: 'example', params: {}, question: 'test',
};
function request() {
  return new NextRequest('https://example.invalid/?project_id=p', {
    method: 'POST', body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', network);
  permission.mockResolvedValue({ authorized: true });
  for (const key of Object.keys(rows)) delete rows[key];
  Object.assign(rows, { dd_requests: body, ip_requests: body, dd_tools: { requires_project: true } });
  from.mockImplementation((table: string) => ({
    data: rows[table], error: null,
    select() { return this; }, neq() { return this; }, eq() { return this; }, in() { return this; },
    order() { return this; }, limit() { return this; }, single() { return this; },
    insert: write, update: write, upsert: write, delete: write,
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  expect(network).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
});

it.each([
  [harvey, 'can_edit_tasks'], [completion, 'can_edit_tasks'], [upload, 'can_edit_tasks'],
  [tool, 'can_edit_tasks'], [history, 'can_view_all_areas'], [sync, 'can_manage_roles'],
  [ip, 'can_view_reports'], [company, 'can_view_reports'], [reports, 'can_view_reports'],
] as const)('checks %s permission %s before returning 503', async (handler, role) => {
  permission.mockResolvedValueOnce({ authorized: false, error: new Response(null, { status: 403 }) });
  expect((await handler(request())).status).toBe(403);
  expect(permission).toHaveBeenCalledWith(expect.anything(), 'p', role);
  const response = await handler(request());
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({ success: false, error: expect.stringContaining('no disponible') });
});

it('retains stored Vault metadata and returns real search excerpts without synthesis', async () => {
  const vault_sync = { status: 'synced', chunks_uploaded: 7 };
  rows.vdr_documents = [{ id: 'doc', metadata: { vault_sync } }];
  expect((await (await vaultHistory(request())).json()).documents[0].vault_sync).toEqual(vault_sync);
  search.mockResolvedValue([{ content: 'Texto del documento', similarity: 0.9, chunk_id: 'chunk' }]);
  expect(await (await rag(request())).json()).toMatchObject({
    answer: expect.stringContaining('no disponible'), metadata: { model_used: 'none' },
    sources: [{ content_preview: 'Texto del documento', chunk_id: 'chunk' }],
  });
});

it('preserves manual phases and refuses active skills and missing templates', async () => {
  const req = { workflow_key: 'test', project_id: 'p', input: {}, phase: 'review' };
  const phase = { phase: 'review', hitl_required: true, skills: [] as string[] };
  template.mockResolvedValue({ latest_version: { hitl_policy: { required_areas: [] }, phases: [phase] } });
  expect(await executeWorkflow(req)).toMatchObject({
    success: true, hitl_required: true, report_section: expect.stringContaining('Avance manual'),
  });
  phase.skills.push('skill');
  rows.dd_skills_catalog = [];
  expect((await executeWorkflow(req)).manual_required).toBe(true);
  rows.dd_skills_catalog = [{ skill_key: 'skill' }];
  await expect(executeWorkflow(req)).rejects.toThrow('no disponible');
  template.mockResolvedValue(null);
  await expect(executeWorkflow(req)).rejects.toThrow('no disponible');
});

it('refuses automatic report generation before persistence', async () => {
  const template = REPORT_TEMPLATES.societario_standard;
  const evidencePack = buildEvidencePack({ template, sources: [] });
  await expect(generateReport({ template, evidencePack, prompt: 'test' })).rejects.toThrow('no disponible');
  expect(from).not.toHaveBeenCalled();
});

it('uses patterns and deterministic summaries even for low-confidence documents', async () => {
  rows.vdr_documents = { name: 'Acta de junta', content_hash: 'hash' };
  rows.vdr_chunks = [];
  expect(await classifyDocument('doc')).toMatchObject({ method: 'pattern', document_type: 'acta_junta' });
  rows.vdr_documents = { name: 'xyz' };
  expect((await classifyDocument('doc', { useAiFallback: true })).method).toBe('fallback');
  expect(await generateFindingSummary({ title: 'Ejemplo', severity: 'high', area_code: 'LAB' }))
    .toBe('Hallazgo de riesgo alto en área LAB: Ejemplo');
});

it('reads historical facts and fails on cache misses or forced extraction', async () => {
  rows.vdr_documents = { content_hash: 'hash' };
  rows.vdr_chunks = [];
  rows.dd_document_facts = { id: 'saved', version: 7, extraction_method: 'ai_harvey' };
  expect(await extractDocumentFacts('doc', 'p')).toMatchObject({
    cached: true, version: 7, factId: 'saved', extractionMethod: 'ai_harvey',
  });
  await expect(extractDocumentFacts('doc', 'p', { forceReExtract: true })).rejects.toThrow('no disponible');
  rows.dd_document_facts = null;
  await expect(extractDocumentFacts('doc', 'p')).rejects.toThrow('no disponible');
});

it('does not advance, append history or archive a report on manual or unavailable execution', async () => {
  const phase = { phase: 'review', skills: [] as string[] };
  rows.dd_workflow_instances = { id: 'instance', project_id: 'p', status: 'in_progress', current_phase: 'review' };
  rows.dd_workflow_templates = { template_key: 'test' };
  rows.dd_workflow_template_versions = { phases: [phase] };
  template.mockResolvedValue({ latest_version: { phases: [phase], hitl_policy: { required_areas: [] } } });
  const req = { instanceId: 'instance' };
  expect(await runWorkflowInstance(req)).toMatchObject({ message: expect.stringContaining('Avance manual') });
  phase.skills.push('skill');
  rows.dd_skills_catalog = [{ skill_key: 'skill' }];
  expect(await runWorkflowInstance(req)).toMatchObject({
    success: false, message: expect.stringContaining('no disponible'),
  });
});

it('generates local conclusions even when the AI budget is zero', async () => {
  rows.dd_findings = [{ area_code: 'LAB', severity: 'high', title: 'Ejemplo', relevance_tier: 1 }];
  const update = vi.fn().mockReturnValue({ eq: vi.fn() });
  const query = from.getMockImplementation()!;
  from.mockImplementation((table: string) => table === 'dd_area_conclusions'
    ? { ...query(table), data: [], update } : query(table));
  const result = await runConcludePhase(
    { aiBudgetUsed: 0 } as Parameters<typeof runConcludePhase>[0],
    { projectId: 'p', aiBudgetPerCycle: 0 } as Parameters<typeof runConcludePhase>[1],
  );
  expect(result).toMatchObject({ aiCallsMade: 0, conclusionsGenerated: 1 });
  expect(update).toHaveBeenCalledWith(expect.objectContaining({
    conclusion_narrative: expect.stringContaining('alta severidad'),
  }));
});
