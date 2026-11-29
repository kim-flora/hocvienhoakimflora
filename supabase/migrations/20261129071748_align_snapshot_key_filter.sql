do $patch$
declare
  target regprocedure := 'public.kf_patch_snapshot(jsonb,jsonb,text[],text[])'::regprocedure;
  definition text := pg_catalog.pg_get_functiondef(target);
  old_filter constant text := $old$or k ~* '(auth|password|secret|token|session|pin)'$old$;
  new_filter constant text := $new$or k ~* '(^|[_:-])(auth|password|secret|token|session|pin)($|[_:-])'$new$;
begin
  if strpos(definition,new_filter)>0 then return; end if;
  if strpos(definition,old_filter)=0 then raise exception 'Unexpected snapshot key filter'; end if;
  execute replace(definition,old_filter,new_filter);
end
$patch$;
