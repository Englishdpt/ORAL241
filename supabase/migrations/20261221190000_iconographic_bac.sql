-- BAC iconographic upload: typed image RPC. Keep the 2-argument signature for older clients.
create or replace function public.add_uploaded_image(p_title text, p_image text, p_doc_type text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_doc_type not in ('photograph','cartoon','advert','cover','other') then raise exception 'invalid document type'; end if;
  if p_image is null or p_image not like 'data:image/jpeg;base64,%' then raise exception 'invalid image'; end if;
  if length(p_image) < 2000 or length(p_image) > 600000 then raise exception 'image size'; end if;
  update public.profiles set credits = credits - 1
    where id = auth.uid() and role = 'student' and credits >= 1;
  if not found then raise exception 'no credit'; end if;
  insert into public.texts (title, body, owner_id, kind, image, doc_type)
    values (left(trim(coalesce(nullif(p_title, ''), 'Mon image')), 120), '', auth.uid(), 'image', p_image, p_doc_type)
    returning id into v_id;
  insert into public.credit_ledger (student_id, delta, reason, note)
    values (auth.uid(), -1, 'upload_image', v_id::text);
  return v_id;
end;
$$;

create or replace function public.add_uploaded_image(p_title text, p_image text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.add_uploaded_image(p_title, p_image, 'other');
end;
$$;

revoke all on function public.add_uploaded_image(text,text,text) from public, anon;
revoke all on function public.add_uploaded_image(text,text) from public, anon;
grant execute on function public.add_uploaded_image(text,text,text) to authenticated;
grant execute on function public.add_uploaded_image(text,text) to authenticated;
