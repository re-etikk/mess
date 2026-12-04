-- Partner compliance & building-level onboarding location fields
-- Safe idempotent migration matching existing provider_compliance_documents schema

ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS fssai_number TEXT,
  ADD COLUMN IF NOT EXISTS gstin TEXT,
  ADD COLUMN IF NOT EXISTS service_radius_km INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS building_details TEXT,
  ADD COLUMN IF NOT EXISTS compliance_status TEXT NOT NULL DEFAULT 'submitted';

ALTER TABLE public.provider_compliance_documents
  ADD COLUMN IF NOT EXISTS document_label TEXT,
  ADD COLUMN IF NOT EXISTS uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_provider_compliance_provider
  ON public.provider_compliance_documents (provider_id, document_type);
