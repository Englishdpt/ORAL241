ALTER TABLE public.texts
  ADD COLUMN IF NOT EXISTS source_layout text NOT NULL DEFAULT 'unknown';

ALTER TABLE public.texts
  DROP CONSTRAINT IF EXISTS texts_source_layout_check;

ALTER TABLE public.texts
  ADD CONSTRAINT texts_source_layout_check
  CHECK (source_layout IN ('visual-lines', 'paragraphs', 'mixed', 'unknown'));

DROP FUNCTION IF EXISTS public.add_uploaded_text(text, text);

CREATE FUNCTION public.add_uploaded_text(
  p_title text,
  p_body text,
  p_source_layout text DEFAULT 'unknown'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid;
  v_layout text := COALESCE(NULLIF(p_source_layout, ''), 'unknown');
BEGIN
  IF length(trim(COALESCE(p_body, ''))) < 20 THEN
    RAISE EXCEPTION 'text too short';
  END IF;
  IF length(p_body) > 8000 THEN
    RAISE EXCEPTION 'text too long';
  END IF;
  IF v_layout NOT IN ('visual-lines', 'paragraphs', 'mixed', 'unknown') THEN
    RAISE EXCEPTION 'invalid source layout';
  END IF;
  UPDATE public.profiles
  SET credits = credits - 1
  WHERE id = auth.uid() AND role = 'student' AND credits >= 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no credit';
  END IF;
  INSERT INTO public.texts (title, body, owner_id, source_layout)
  VALUES (LEFT(TRIM(COALESCE(NULLIF(p_title, ''), 'Mon texte')), 120), p_body, auth.uid(), v_layout)
  RETURNING id INTO v_id;
  INSERT INTO public.credit_ledger (student_id, delta, reason, note)
  VALUES (auth.uid(), -1, 'upload_text', v_id::text);
  RETURN v_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.add_uploaded_text(text, text, text) TO authenticated;