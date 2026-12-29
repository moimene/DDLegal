import { supabaseAdmin } from '@/lib/supabase-admin';
import { computeContentHash } from '@/lib/vdr/content-hash';

// ============================================================================
// Types
// ============================================================================

export interface DocumentFacts {
  document_type: string | null;
  document_subtype: string | null;
  area_codes: string[];
  jurisdiction: string | null;
  language: string;
  parties: Party[];
  effective_date: string | null;
  expiration_date: string | null;
  signing_date: string | null;
  key_dates: KeyDate[];
  amounts: Amount[];
  total_value: number | null;
  total_value_currency: string;
  clauses: Clause[];
  obligations: Obligation[];
}

export interface Party {
  name: string;
  role: 'vendor' | 'client' | 'employer' | 'employee' | 'licensor' | 'licensee' | 'other';
  normalized_id?: string;
  is_target: boolean;
  is_counterparty: boolean;
}

export interface KeyDate {
  type: string;
  date: string;
  description: string;
}

export interface Amount {
  type: 'contract_value' | 'penalty' | 'cap' | 'deductible' | 'salary' | 'fee' | 'other';
  amount: number;
  currency: string;
  description?: string;
  annualized: boolean;
}

export interface Clause {
  clause_type: string;
  present: boolean;
  page?: number;
  excerpt?: string;
  confidence: number;
}

export interface Obligation {
  type: string;
  description: string;
  party: string;
  deadline?: string;
  consequence?: string;
}

// ============================================================================
// Area-Specific Extraction Interfaces
// ============================================================================

export interface AnnualAccountsFacts {
  ejercicio: string;
  fecha_formulacion: string | null;
  fecha_aprobacion: string | null;
  fecha_deposito: string | null;
  estado_deposito: 'depositado' | 'pendiente' | 'defectuoso' | 'no_depositado';
  patrimonio_neto: number | null;
  capital_social: number | null;
  reserva_legal: number | null;
  reservas_indisponibles: number | null;
  resultado_ejercicio: number | null;
  audit: {
    existe: boolean;
    tipo_opinion: 'favorable' | 'salvedades' | 'desfavorable' | 'denegada' | null;
    going_concern: boolean;
    KAM_count: number;
    enfasis_count: number;
  };
  distribution: {
    dividendos_aprobados: number | null;
    dividendos_a_cuenta: number | null;
    aplicacion_resultado: Record<string, number>;
  };
  related_parties: {
    operaciones_vinculadas: Array<{ parte: string; importe: number; tipo: string }>;
    saldos_vinculadas: number | null;
  };
  contingencies: {
    garantias_otorgadas: number | null;
    litigios_revelados: string[];
    compromisos_fuera_balance: number | null;
  };
  treasury_shares: {
    existencia: boolean;
    importe: number | null;
  };
}

export interface LitigationFacts {
  procedimientos: Array<{
    juzgado: string;
    numero_autos: string;
    tipo: string;
    demandante: string;
    demandado: string;
    cuantia: number | null;
    estado_procesal: string;
  }>;
  provision_NIC37: {
    probable: boolean;
    importe_estimado: number | null;
  };
  compliance: {
    programa_existe: boolean;
    canal_denuncias: boolean;
    ultima_revision: string | null;
  };
}

export interface AdministrativeFacts {
  licencias: Array<{
    tipo: string;
    autoridad: string;
    numero: string;
    fecha_concesion: string | null;
    fecha_vencimiento: string | null;
  }>;
  subvenciones: Array<{
    organismo: string;
    importe: number;
    estado: string;
    obligaciones_pendientes: string[];
  }>;
  contratos_publicos: Array<{
    licitador: string;
    importe: number;
    plazo: string;
  }>;
}

export interface PIFacts {
  registros: Array<{
    tipo: 'marca' | 'patente' | 'diseno' | 'nombre_comercial' | 'otro';
    numero_registro: string;
    clases_niza: number[];
    territorio: string;
    fecha_concesion: string | null;
    fecha_renovacion: string | null;
    titular: string;
    estado: 'vigente' | 'caducada' | 'en_tramite' | 'cancelada';
  }>;
  licencias: Array<{
    tipo: 'inbound' | 'outbound';
    licenciante: string;
    licenciatario: string;
    exclusiva: boolean;
    territorio: string;
    royalty_percent: number | null;
    duracion: string | null;
    objeto: string;
  }>;
  conflictos: Array<{
    tipo: 'oposicion' | 'nulidad' | 'infraccion' | 'otro';
    contraparte: string;
    estado: string;
    riesgo: 'alto' | 'medio' | 'bajo';
  }>;
}

export interface LaboralFacts {
  plantilla: {
    total: number | null;
    fijos: number | null;
    temporales: number | null;
    directivos: number | null;
    fecha_datos: string | null;
  };
  convenio: {
    vigente: boolean;
    denominacion: string | null;
    fecha_vencimiento: string | null;
    ultraactividad: boolean;
  };
  litigios: Array<{
    tipo: 'despido' | 'reclamacion_cantidad' | 'accidente' | 'acoso' | 'otro';
    demandante: string;
    cuantia: number | null;
    estado: string;
    provision: number | null;
  }>;
  alta_direccion: Array<{
    nombre: string;
    cargo: string;
    blindaje_meses: number | null;
    non_compete_meses: number | null;
    retribucion_fija: number | null;
    retribucion_variable: number | null;
  }>;
  ERE_ERTE: {
    vigente: boolean;
    tipo: 'ERE' | 'ERTE' | null;
    afectados: number | null;
    fecha_fin: string | null;
  };
}

export interface FiscalFacts {
  modelo: string | null;
  ejercicio: string | null;
  resultado_fiscal: number | null;
  bases_imponibles_negativas: number | null;
  creditos_fiscales: number | null;
  provisiones_fiscales: number | null;
  precios_transferencia: {
    existe_documentacion: boolean;
    entidades_vinculadas: string[];
    riesgo_ajuste: 'alto' | 'medio' | 'bajo' | null;
  };
  inspecciones: {
    abiertas: Array<{ impuesto: string; ejercicios: string; estado: string }>;
    actas_firmadas: Array<{ impuesto: string; importe: number; conformidad: boolean }>;
    recursos_pendientes: Array<{ organo: string; cuantia: number; estado: string }>;
  };
}

// Extend DocumentFacts with optional area-specific fields
export interface ExtendedDocumentFacts extends DocumentFacts {
  annual_accounts?: AnnualAccountsFacts;
  litigation?: LitigationFacts;
  administrative?: AdministrativeFacts;
  pi?: PIFacts;
  laboral?: LaboralFacts;
  fiscal?: FiscalFacts;
}

export interface ExtractionResult {
  factId: string;
  documentId: string;
  projectId: string;
  facts: DocumentFacts;
  extractionMethod: 'ai_harvey' | 'rule_based' | 'manual' | 'hybrid';
  extractionConfidence: number;
  extractionModel: string;
  cached: boolean;
  version: number;
}

export interface ExtractionOptions {
  forceReExtract?: boolean;
  extractionModel?: string;
}

// ============================================================================
// Extraction Prompt Template
// ============================================================================

const CA_EXTRACTION_EXTENSION = `

7. ANNUAL ACCOUNTS (if document is cuentas_anuales or informe_auditoria)
   Extract:
   - ejercicio, fecha_formulacion, fecha_aprobacion, fecha_deposito, estado_deposito
   - patrimonio_neto, capital_social, reserva_legal, reservas_indisponibles, resultado_ejercicio
   - audit: { existe, tipo_opinion, going_concern, KAM_count, enfasis_count }
   - distribution: { dividendos_aprobados, dividendos_a_cuenta, aplicacion_resultado }
   - related_parties: { operaciones_vinculadas[], saldos_vinculadas }
   - contingencies: { garantias_otorgadas, litigios_revelados[], compromisos_fuera_balance }
   - treasury_shares: { existencia, importe }

   Add to response: "annual_accounts": { ... }
`;

const LIT_EXTRACTION_EXTENSION = `

8. LITIGATION (if area_codes includes LIT)
   Extract:
   - procedimientos: [{ juzgado, numero_autos, tipo, demandante, demandado, cuantia, estado_procesal }]
   - provision_NIC37: { probable, importe_estimado }
   - compliance: { programa_existe, canal_denuncias, ultima_revision }

   Add to response: "litigation": { ... }
`;

const ADM_EXTRACTION_EXTENSION = `

9. ADMINISTRATIVE (if area_codes includes ADM)
   Extract:
   - licencias: [{ tipo, autoridad, numero, fecha_concesion, fecha_vencimiento }]
   - subvenciones: [{ organismo, importe, estado, obligaciones_pendientes }]
   - contratos_publicos: [{ licitador, importe, plazo }]

   Add to response: "administrative": { ... }
`;

const PI_EXTRACTION_EXTENSION = `

10. INTELLECTUAL PROPERTY (if area_codes includes PI)
    Extract:
    - registros: [{ tipo (marca/patente/diseno/nombre_comercial/otro), numero_registro, clases_niza[], territorio, fecha_concesion, fecha_renovacion, titular, estado }]
    - licencias: [{ tipo (inbound/outbound), licenciante, licenciatario, exclusiva, territorio, royalty_percent, duracion, objeto }]
    - conflictos: [{ tipo, contraparte, estado, riesgo }]

    Add to response: "pi": { ... }
`;

const LAB_EXTRACTION_EXTENSION = `

11. LABOR (if area_codes includes LAB)
    Extract:
    - plantilla: { total, fijos, temporales, directivos, fecha_datos }
    - convenio: { vigente, denominacion, fecha_vencimiento, ultraactividad }
    - litigios: [{ tipo, demandante, cuantia, estado, provision }]
    - alta_direccion: [{ nombre, cargo, blindaje_meses, non_compete_meses, retribucion_fija, retribucion_variable }]
    - ERE_ERTE: { vigente, tipo, afectados, fecha_fin }

    Add to response: "laboral": { ... }
`;

const FISC_EXTRACTION_EXTENSION = `

12. FISCAL (if area_codes includes FISC)
    Extract:
    - modelo, ejercicio, resultado_fiscal
    - bases_imponibles_negativas, creditos_fiscales, provisiones_fiscales
    - precios_transferencia: { existe_documentacion, entidades_vinculadas[], riesgo_ajuste }
    - inspecciones: { abiertas[], actas_firmadas[], recursos_pendientes[] }

    Add to response: "fiscal": { ... }
`;

/**
 * Builds area-specific extraction prompt extensions based on area codes and document type.
 * Used to augment the base EXTRACTION_PROMPT with additional extraction instructions.
 *
 * @param areaCodes - Array of area codes (MERC, LIT, ADM, etc.)
 * @param docType - Document type (cuentas_anuales, informe_auditoria, etc.)
 * @returns Additional prompt text to append to the base extraction prompt
 */
export function getAreaExtensions(areaCodes: string[], docType: string): string {
  const extensions: string[] = [];

  // CA extraction for annual accounts documents
  const caDocTypes = ['cuentas_anuales', 'informe_auditoria', 'certificado_rm', 'einf'];
  if (areaCodes.includes('MERC') && caDocTypes.includes(docType)) {
    extensions.push(CA_EXTRACTION_EXTENSION);
  }

  // LIT extraction
  if (areaCodes.includes('LIT')) {
    extensions.push(LIT_EXTRACTION_EXTENSION);
  }

  // ADM extraction
  if (areaCodes.includes('ADM')) {
    extensions.push(ADM_EXTRACTION_EXTENSION);
  }

  // PI extraction
  if (areaCodes.includes('PI')) {
    extensions.push(PI_EXTRACTION_EXTENSION);
  }

  // LAB extraction
  if (areaCodes.includes('LAB')) {
    extensions.push(LAB_EXTRACTION_EXTENSION);
  }

  // FISC extraction
  if (areaCodes.includes('FISC')) {
    extensions.push(FISC_EXTRACTION_EXTENSION);
  }

  return extensions.join('\n');
}

// ============================================================================
// Main Extraction Function
// ============================================================================

/**
 * Read historical facts only when the document content still matches.
 *
 * @param documentId - UUID of the VDR document
 * @param projectId - UUID of the project
 * @param options - Extraction options
 * @returns Extraction result with facts and metadata
 */
export async function extractDocumentFacts(
  documentId: string,
  projectId: string,
  options: ExtractionOptions = {}
): Promise<ExtractionResult> {
  const { forceReExtract = false } = options;

  // 1. Fetch document metadata
  const { data: doc, error: docError } = await supabaseAdmin
    .from('vdr_documents')
    .select('id, name, description, category, area_code, content_hash')
    .eq('id', documentId)
    .single();

  if (docError || !doc) {
    throw new Error(`Document not found: ${documentId}`);
  }

  // 2. Fetch document chunks for content
  const { data: chunks, error: chunksError } = await supabaseAdmin
    .from('vdr_chunks')
    .select('content, chunk_index, page_number, section_title')
    .eq('document_id', documentId)
    .order('chunk_index', { ascending: true });

  if (chunksError) {
    throw new Error(`Failed to fetch chunks: ${chunksError.message}`);
  }

  const chunksText = (chunks || []).map(c => c.content).join('\n\n---\n\n');
  const contentHash = doc.content_hash || computeContentHash(chunksText);

  // 3. Check cache - skip if content unchanged and not forcing re-extraction
  if (!forceReExtract) {
    const { data: existingFacts } = await supabaseAdmin
      .from('dd_document_facts')
      .select('*')
      .eq('document_id', documentId)
      .eq('project_id', projectId)
      .eq('source_content_hash', contentHash)
      .single();

    if (existingFacts) {
      return {
        factId: existingFacts.id,
        documentId,
        projectId,
        facts: {
          document_type: existingFacts.document_type,
          document_subtype: existingFacts.document_subtype,
          area_codes: existingFacts.area_codes || [],
          jurisdiction: existingFacts.jurisdiction,
          language: existingFacts.language || 'es',
          parties: existingFacts.parties || [],
          effective_date: existingFacts.effective_date,
          expiration_date: existingFacts.expiration_date,
          signing_date: existingFacts.signing_date,
          key_dates: existingFacts.key_dates || [],
          amounts: existingFacts.amounts || [],
          total_value: existingFacts.total_value,
          total_value_currency: existingFacts.total_value_currency || 'EUR',
          clauses: existingFacts.clauses || [],
          obligations: existingFacts.obligations || [],
        },
        extractionMethod: existingFacts.extraction_method,
        extractionConfidence: existingFacts.extraction_confidence,
        extractionModel: existingFacts.extraction_model,
        cached: true,
        version: existingFacts.version,
      };
    }
  }

  throw new Error('Extracción de hechos no disponible');
}

/**
 * Batch extract facts for multiple documents.
 */
export async function extractDocumentFactsBatch(
  documents: Array<{ documentId: string; projectId: string }>,
  options: ExtractionOptions = {}
): Promise<ExtractionResult[]> {
  const results: ExtractionResult[] = [];

  for (const { documentId, projectId } of documents) {
    try {
      const result = await extractDocumentFacts(documentId, projectId, options);
      results.push(result);
    } catch (error) {
      console.error(`[fact-extractor] Failed to extract facts for ${documentId}:`, error);
      // Continue with next document
    }
  }

  return results;
}

/**
 * Get facts for a document (read-only).
 */
export async function getDocumentFacts(
  documentId: string,
  projectId: string
): Promise<DocumentFacts | null> {
  const { data } = await supabaseAdmin
    .from('dd_document_facts')
    .select('*')
    .eq('document_id', documentId)
    .eq('project_id', projectId)
    .single();

  if (!data) return null;

  return {
    document_type: data.document_type,
    document_subtype: data.document_subtype,
    area_codes: data.area_codes || [],
    jurisdiction: data.jurisdiction,
    language: data.language || 'es',
    parties: data.parties || [],
    effective_date: data.effective_date,
    expiration_date: data.expiration_date,
    signing_date: data.signing_date,
    key_dates: data.key_dates || [],
    amounts: data.amounts || [],
    total_value: data.total_value,
    total_value_currency: data.total_value_currency || 'EUR',
    clauses: data.clauses || [],
    obligations: data.obligations || [],
  };
}
