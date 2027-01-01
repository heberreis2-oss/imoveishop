-- Fase 04.3.2-B.1 - Testes de privacidade
begin;

reset role;

select set_config(
    'request.jwt.claims',
    jsonb_build_object(
        'sub',
        (select user_id from public.admin_users
         where is_active order by created_at limit 1),
        'role','authenticated'
    )::text,
    true
);

set local role authenticated;

do $$
declare
    v_id uuid;
    v_payload jsonb;
begin
    v_payload := jsonb_build_object(
        'title','Teste temporario de privacidade',
        'reference_code','SEC-005',
        'slug','teste-privacidade-005',
        'property_type_id',
        (select id from public.property_types order by name limit 1),
        'category_id',
        (select id from public.categories order by name limit 1),
        'purpose','sale',
        'modality','third_party',
        'description','Teste temporario',
        'city','Maringa',
        'state','PR',
        'neighborhood','Centro',
        'street','Rua de Teste',
        'street_number','100',
        'latitude','-23.420000',
        'longitude','-51.930000',
        'show_public_address',false,
        'availability','available',
        'publication_status','published',
        'feature_ids','[]'::jsonb
    );

    v_id := public.admin_save_manual_property(v_payload);

    if not exists (
        select 1 from public.property_addresses
        where property_id=v_id
          and latitude=-23.420000
          and longitude=-51.930000
          and not show_public_address
    ) then
        raise exception 'FAIL: coordenadas privadas ausentes';
    end if;

    if not exists (
        select 1
        from public.properties p
        join public.locations l on l.id=p.location_id
        where p.id=v_id
          and l.latitude is null
          and l.longitude is null
    ) then
        raise exception 'FAIL: coordenadas privadas expostas';
    end if;

    perform public.admin_save_manual_property(
        v_payload || jsonb_build_object(
            'id',v_id,
            'show_public_address',true,
            'public_address','Rua de Teste, 100, Centro, Maringa, PR'
        )
    );

    if not exists (
        select 1
        from public.properties p
        join public.locations l on l.id=p.location_id
        where p.id=v_id
          and l.latitude=-23.420000
          and l.longitude=-51.930000
    ) then
        raise exception 'FAIL: coordenadas publicas ausentes';
    end if;

    perform public.admin_save_manual_property(
        v_payload || jsonb_build_object(
            'id',v_id,
            'show_public_address',false
        )
    );

    if not exists (
        select 1
        from public.properties p
        join public.locations l on l.id=p.location_id
        where p.id=v_id
          and l.latitude is null
          and l.longitude is null
          and l.address_public is null
    ) then
        raise exception 'FAIL: revogacao de privacidade';
    end if;

    begin
        perform public.admin_save_manual_property(
            v_payload || jsonb_build_object(
                'id',v_id,'latitude','91'
            )
        );
        raise exception 'FAIL: latitude invalida aceita';
    exception
        when check_violation then null;
    end;

    begin
        perform public.admin_save_manual_property(
            v_payload || jsonb_build_object(
                'id',v_id,'longitude','181'
            )
        );
        raise exception 'FAIL: longitude invalida aceita';
    exception
        when check_violation then null;
    end;

    begin
        perform public.admin_save_manual_property(
            v_payload || jsonb_build_object(
                'id',v_id,'longitude',''
            )
        );
        raise exception 'FAIL: coordenadas incompletas aceitas';
    exception
        when check_violation then null;
    end;

    -- Primeiro imovel com endereco publico.
    perform public.admin_save_manual_property(
        v_payload || jsonb_build_object(
            'id',v_id,
            'show_public_address',true,
            'public_address','Rua de Teste, 100, Centro, Maringa, PR'
        )
    );

    -- Segundo imovel no mesmo endereco.
    perform public.admin_save_manual_property(
        v_payload || jsonb_build_object(
            'reference_code','SEC-005-B',
            'slug','teste-privacidade-005-b',
            'show_public_address',true,
            'public_address','Rua de Teste, 100, Centro, Maringa, PR'
        )
    );

    if (
        select count(distinct location_id)
        from public.properties
        where reference_code in ('SEC-005','SEC-005-B')
    ) <> 2 then
        raise exception 'FAIL: localizacoes independentes';
    end if;

    raise notice 'PASS: dois imoveis no mesmo endereco';

    -- Retorna o primeiro imovel ao modo privado.
    perform public.admin_save_manual_property(
        v_payload || jsonb_build_object(
            'id',v_id,
            'show_public_address',false
        )
    );

    raise notice 'PASS: salvamento e privacidade administrativa';
end;
$$;

reset role;

select set_config(
    'request.jwt.claims',
    '{"role":"anon"}',
    true
);

set local role anon;

do $$
begin
    begin
        perform 1 from public.property_addresses;
        raise exception 'FAIL: anon acessou tabela privada';
    exception
        when insufficient_privilege then null;
    end;

    if not exists (
        select 1
        from public.properties p
        join public.locations l on l.id=p.location_id
        where p.reference_code='SEC-005'
          and l.latitude is null
          and l.longitude is null
          and l.address_public is null
    ) then
        raise exception 'FAIL: leitura publica incorreta';
    end if;

    if not exists (
        select 1
        from public.properties p
        join public.locations l on l.id=p.location_id
        where p.reference_code='SEC-005-B'
          and l.latitude=-23.420000
          and l.longitude=-51.930000
          and l.address_public='Rua de Teste, 100, Centro, Maringa, PR'
    ) then
        raise exception 'FAIL: localizacao publica autorizada indisponivel';
    end if;

    raise notice 'PASS: localizacao publica autorizada';
    raise notice 'PASS: privacidade do visitante';
end;
$$;

reset role;

select set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
    true
);

set local role authenticated;

do $$
begin
    if exists(select 1 from public.property_addresses) then
        raise exception 'FAIL: usuario comum acessou endereco privado';
    end if;

    raise notice 'PASS: privacidade do usuario comum';
end;
$$;

reset role;

-- Simula adulteracao direta das coordenadas publicas.
update public.locations
set latitude=-22.000000
where id=(
    select location_id
    from public.properties
    where reference_code='SEC-005-B'
);

select set_config(
    'request.jwt.claims',
    '{"role":"anon"}',
    true
);

set local role anon;

do $$
begin
    if exists (
        select 1
        from public.properties p
        join public.locations l on l.id=p.location_id
        where p.reference_code='SEC-005-B'
    ) then
        raise exception 'FAIL: localizacao adulterada exposta';
    end if;

    raise notice 'PASS: bloqueio de coordenadas adulteradas';
end;
$$;

reset role;
rollback;

select 'PASS: location_privacy_checks' as resultado;