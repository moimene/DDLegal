import { supabaseAdmin } from '@/lib/supabase-admin';
import { loadWorkflowTemplate } from './template-loader';
import { WORKFLOW_TEMPLATES_FEATURE_FLAG } from './template-types';
import type {
  WorkflowExecutionRequest,
  WorkflowExecutionResult,
} from './types';

// Feature flag for Finding Objectives v2.0
export const FINDING_OBJECTIVES_FEATURE_FLAG = 'FINDING_OBJECTIVES';

/**
 * Check if Finding Objectives mode is enabled.
 * Requires FINDINGS_FIRST to be true as well.
 */
export function isFindingObjectivesEnabled(): boolean {
  const foFlag = process.env[FINDING_OBJECTIVES_FEATURE_FLAG] === 'true';
  const ffFlag = process.env.FINDINGS_FIRST === 'true';

  if (foFlag && !ffFlag) {
    console.warn('[WorkflowEngine] FINDING_OBJECTIVES requires FINDINGS_FIRST=true');
    return false;
  }

  return foFlag && ffFlag;
}

function noAutomationResult(
  req: WorkflowExecutionRequest,
  hitlRequired: boolean,
): WorkflowExecutionResult {
  const scope = req.phase ? `fase "${req.phase}"` : 'workflow';
  return {
    success: true,
    manual_required: true,
    workflow_key: req.workflow_key,
    report_section: `No hay skills automatizadas activas para ${scope}. Avance manual requerido.`,
    findings: [],
    evidence_refs: [],
    hitl_required: hitlRequired,
    source: 'gateway',
  };
}

export class WorkflowUnavailableError extends Error {
  constructor() {
    super('Ejecución automática de workflows no disponible');
  }
}

export async function executeWorkflow(
  req: WorkflowExecutionRequest
): Promise<WorkflowExecutionResult> {
  const flag = (process.env[WORKFLOW_TEMPLATES_FEATURE_FLAG] || '').toLowerCase();
  if (flag && !['1', 'true', 'enabled', 'on'].includes(flag)) {
    throw new WorkflowUnavailableError();
  }

  const template = await loadWorkflowTemplate(req.workflow_key);
  if (!template) throw new WorkflowUnavailableError();

  // Determine HITL requirement from template's hitl_policy + phase-level flags
  const hitlRequired =
    template.latest_version.hitl_policy.required_areas.length > 0 ||
    template.latest_version.phases.some((p) => p.hitl_required);

  const selectedPhases = req.phase
    ? template.latest_version.phases.filter((p) => p.phase === req.phase)
    : template.latest_version.phases;

  if (!selectedPhases.length) throw new WorkflowUnavailableError();
  const keys = selectedPhases.flatMap(phase => phase.skills);
  if (!keys.length) return noAutomationResult(req, hitlRequired);

  const { data, error } = await supabaseAdmin
    .from('dd_skills_catalog')
    .select('skill_key')
    .in('skill_key', keys)
    .eq('is_active', true);

  if (!error && data?.length === 0) return noAutomationResult(req, hitlRequired);
  throw new WorkflowUnavailableError();
}
