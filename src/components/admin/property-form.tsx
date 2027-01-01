"use client";

import Link from "next/link";
import { PropertyLocationMap } from "./property-location-map";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Archive, Check, ChevronLeft, ChevronRight, Eye, ImageIcon, Save, Send, Undo2 } from "lucide-react";
import { savePropertyAction, type PropertyActionState } from "@/app/admin/(protected)/imoveis/actions";
import { PropertyMediaManager, type PropertyMediaSummary } from "@/components/admin/property-media-manager";
import { quantityLabel } from "@/lib/property-display";
import { firstErrorStep, propertyFieldLabels } from "@/lib/property-form-validation";

type Option = { id:string; name:string; slug?:string; kind?:string; section?:string; feature_property_types?:Array<{property_type_id:string}> };
type DevelopmentOption = { id:string; name:string; description?:string|null; publication_status:string };
type Props = { initial?: Record<string,unknown> | null; categories:Option[]; types:Option[]; features:Option[]; developments:DevelopmentOption[] };
const steps = ["Dados básicos","Localização","Características","Valores","Mídias","Revisão"];
const initialState: PropertyActionState = { ok:false };
const value = (record:Record<string,unknown>|null|undefined,key:string) => record?.[key] == null ? "" : String(record[key]);

export function PropertyForm({ initial, categories, types, features, developments }: Props) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [step,setStep] = useState(0);
  const [dirty,setDirty] = useState(false);
  const [review,setReview] = useState<Record<string,string>>({});
  const [cepLoading,setCepLoading] = useState(false);
  const [geocodeLoading,setGeocodeLoading] = useState(false);
  const [cepMessage,setCepMessage] = useState("");
  const cepRequest = useRef(0);
  const cepAbort = useRef<AbortController | null>(null);
  const autoSaveButtonRef = useRef<HTMLButtonElement>(null);
  const pendingStepRef = useRef<number | null>(null);
  const autoSaveErrorRef = useRef<Record<string,string> | null>(null);
  const skipUnsavedWarningRef = useRef(false);
  const [autoSaving,setAutoSaving] = useState(false);
  const [visibleErrors,setVisibleErrors] = useState<Record<string,string>>({});
  const [navigationMessage,setNavigationMessage] = useState("");
  const [propertyTypeId,setPropertyTypeId] = useState(value(initial,"property_type_id"));

  const lookupCep = async (rawCep: string): Promise<boolean> => {
    const cep = rawCep.replace(/\D/g, "");
    const requestId = ++cepRequest.current;
    cepAbort.current?.abort();

    setCepMessage("");
    setCepLoading(false);

    if (cep.length !== 8) {
      setCepMessage("Informe um CEP com 8 dígitos.");
      return false;
    }

    setCepLoading(true);
    const controller = new AbortController();
    cepAbort.current = controller;

    try {
      const response = await fetch(`/api/admin/postal-code?cep=${cep}`, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)])
      });
      const data = await response.json() as {
        error?: string;
        street?: string;
        neighborhood?: string;
        city?: string;
        state?: string;
      };

      if (requestId !== cepRequest.current) return false;

      if (!response.ok) {
        setCepMessage(data.error || "Não foi possível consultar o CEP. Preencha o endereço manualmente.");
        return false;
      }

      const form = formRef.current;
      if (!form) return false;

      const fields: Record<string, unknown> = {
        street: data.street,
        neighborhood: data.neighborhood,
        city: data.city,
        state: data.state
      };

      for (const [name, content] of Object.entries(fields)) {
        const field = form.elements.namedItem(name);

        if (
          field instanceof HTMLInputElement &&
          typeof content === "string"
        ) {
          field.value = content;
        }
      }

      setDirty(true);
      form.dispatchEvent(new Event("hr-address-changed"));
      setCepMessage("Endereço localizado. Confira os dados.");

      return true;

    } catch (error) {
      if (requestId === cepRequest.current) {
        setCepMessage(
          error instanceof Error && error.name === "TimeoutError"
            ? "A consulta do CEP excedeu o tempo de resposta. Preencha o endereço manualmente."
            : "Não foi possível consultar o CEP. Preencha o endereço manualmente."
        );
      }

      return false;

    } finally {
      if (requestId === cepRequest.current) {
        setCepLoading(false);
        cepAbort.current = null;
      }
    }
  };

  const locateProperty = async () => {
    const form = formRef.current;
    if (!form || cepLoading || geocodeLoading) return;

    const cep = form.elements.namedItem("postal_code");
    const number = form.elements.namedItem("street_number");

    if (
      !(cep instanceof HTMLInputElement) ||
      !(number instanceof HTMLInputElement)
    ) return;

    if (!number.value.trim()) {
      setCepMessage("Informe o número do imóvel.");
      number.focus();
      return;
    }

    const originalNumber = number.value;
    const found = await lookupCep(cep.value);

    if (!found || number.value !== originalNumber) return;

    const trigger = form.querySelector<HTMLButtonElement>(
      "[data-geocode-trigger]"
    );

    if (trigger && !trigger.disabled) {
      trigger.click();
    }
  };

  const [state,action,pending] = useActionState(savePropertyAction, initialState);
  const location = initial?.locations as Record<string,unknown>|null|undefined;
  const address = initial?.address as Record<string,unknown>|null|undefined;
  const terms = initial?.terms as Record<string,unknown>|null|undefined;
  const selectedFeatures = new Set((initial?.feature_ids as string[]|undefined) ?? []);
  const selectedType = types.find(item=>item.id===propertyTypeId);
  const landType = selectedType?.slug === "terreno";
  const verticalType = ["apartamento","kitnet","studio","loft","cobertura","sala-comercial"].includes(selectedType?.slug??"");
  const featureGroups = [
    ["private","Características privativas"], ["condominium","Características do condomínio"], ["room","Cômodos"], ["other","Outras informações"],
  ] as const;
  const applicableFeatures = (section:string) => features.filter(item=>item.section===section && (!item.feature_property_types?.length || item.feature_property_types.some(link=>link.property_type_id===propertyTypeId)));
  const propertyId = state.propertyId || value(initial,"id");
  const currentStatus = state.ok && state.publicationStatus ? state.publicationStatus : value(initial,"publication_status") || "draft";
  const reviewMedia = (initial?.media as Array<{kind:string;is_public:boolean;is_cover:boolean}>|undefined) ?? [];
  const [mediaSummary,setMediaSummary] = useState<PropertyMediaSummary>({
    photos: reviewMedia.filter(item => item.kind === "photo").length,
    plans: reviewMedia.filter(item => item.kind === "floor_plan").length,
    publicPhotos: reviewMedia.filter(item => item.kind === "photo" && item.is_public).length,
    publicPlans: reviewMedia.filter(item => item.kind === "floor_plan" && item.is_public).length,
    hasCover: reviewMedia.some(item => item.is_cover),
    videos: ((initial?.videos as unknown[]|undefined)??[]).length,
  });
  const updateMediaSummary = useCallback((summary:PropertyMediaSummary) => setMediaSummary(summary), []);
  const stepStorageKey = `hr-property-form-step:${propertyId || "new"}`;

  useEffect(() => {
    const warn = (event:BeforeUnloadEvent) => { if (dirty && !state.ok && !skipUnsavedWarningRef.current) event.preventDefault(); };
    window.addEventListener("beforeunload",warn); return () => window.removeEventListener("beforeunload",warn);
  },[dirty,state.ok]);
  useEffect(() => () => cepAbort.current?.abort(), []);
  useEffect(() => {
    const stored = sessionStorage.getItem(stepStorageKey);
    if (stored === null) return;
    const saved = Number(stored);
    if (Number.isInteger(saved) && saved >= 0 && saved < steps.length) {
      queueMicrotask(() => setStep(saved));
    }
  }, [stepStorageKey]);
  useEffect(() => { sessionStorage.setItem(stepStorageKey, String(step)); }, [step, stepStorageKey]);
  useEffect(() => {
    if (state.ok && state.propertyId && state.publicationStatus) {
      if (pendingStepRef.current !== null) {
        const target = pendingStepRef.current;
        pendingStepRef.current = null;
        sessionStorage.setItem(`hr-property-form-step:${state.propertyId}`, String(target));
        skipUnsavedWarningRef.current = true;
        queueMicrotask(() => {
          setDirty(false);
          setStep(target);
          setAutoSaving(false);
          window.scrollTo({top:0,behavior:"smooth"});
          router.replace(`/admin/imoveis/${state.propertyId}/editar`);
        });
      } else {
        router.refresh();
      }
    }
  },[state,router]);
  useEffect(() => {
    if (!pending && autoSaving && !state.ok && (state.message || state.errors)) {
      pendingStepRef.current = null;
      queueMicrotask(() => setAutoSaving(false));
    }
  }, [autoSaving, pending, state.errors, state.message, state.ok]);
  useEffect(() => {
    if (!state.ok && state.errors && Object.keys(state.errors).length) {
      const target = firstErrorStep(state.errors);
      const preserveCurrentStep = autoSaving || autoSaveErrorRef.current === state.errors;
      if (autoSaving) autoSaveErrorRef.current = state.errors;
      queueMicrotask(() => {
        setVisibleErrors(state.errors ?? {});
        if (!preserveCurrentStep) setStep(target);
      });
    } else if (state.ok) {
      autoSaveErrorRef.current = null;
      queueMicrotask(() => setVisibleErrors({}));
    }
  }, [autoSaving, state.ok, state.errors]);

  const error = (name:string) => visibleErrors[name] ? <small className="admin-field-error">{visibleErrors[name]}</small> : null;
  const captureReview = () => {
    if (!formRef.current) return;
    const form = new FormData(formRef.current);
    const selectText = (name:string) => (formRef.current?.elements.namedItem(name) as HTMLSelectElement | null)?.selectedOptions[0]?.text ?? "Não informado";
    const read = (name:string) => String(form.get(name) ?? "").trim() || "Não informado";
    setReview({title:read("title"),reference:read("reference_code"),type:selectText("property_type_id"),category:selectText("category_id"),purpose:selectText("purpose"),modality:selectText("modality"),description:read("description"),differentials:read("differentials"),location:[read("neighborhood"),read("city"),read("state")].filter(v=>v!=="Não informado").join(", ")||"Não informada",areas:[read("private_area")!=="Não informado"?`${read("private_area")} m² privativos`:"",read("total_area")!=="Não informado"?`${read("total_area")} m² totais`:""].filter(Boolean).join(" · ")||"Não informadas",rooms:[quantityLabel(read("bedrooms"),"quarto","quartos"),quantityLabel(read("suites"),"suíte","suítes"),quantityLabel(read("bathrooms"),"banheiro","banheiros"),quantityLabel(read("parking_spaces"),"vaga","vagas")].join(" · "),price:read("price")!=="Não informado"?new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(read("price"))):"Sob consulta",availability:selectText("availability")});
  };
  const validateCurrentStep = () => {
    const form = formRef.current;
    if (!form) return true;
    const requiredByStep: Record<number,string[]> = {
      0:["title","property_type_id","category_id","purpose","modality","description"],
      1:["city","state"],
      3:["availability"],
    };
    const errors:Record<string,string> = {};
    for (const name of requiredByStep[step] ?? []) {
      const field = form.elements.namedItem(name);
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) {
        if (!field.value.trim()) errors[name] = `${propertyFieldLabels[name]} é obrigatório.`;
      }
    }
    const section = form.querySelectorAll<HTMLElement>(`.admin-form-card:not([hidden]) input[type="number"]`);
    for (const field of section) {
      if (field instanceof HTMLInputElement && field.value && !field.validity.valid) errors[field.name] = "Informe um valor válido.";
    }
    const stateField = form.elements.namedItem("state");
    if (step === 1 && stateField instanceof HTMLInputElement && stateField.value.trim().length !== 2) errors.state = "Use a sigla com 2 letras.";
    if (!Object.keys(errors).length) { setNavigationMessage(""); return true; }
    setVisibleErrors(current => ({...current,...errors}));
    setNavigationMessage("Revise os campos destacados antes de avançar.");
    const first = form.elements.namedItem(Object.keys(errors)[0]);
    if (first instanceof HTMLElement) first.focus();
    return false;
  };
  const go = (next:number) => {
    const target=Math.max(0,Math.min(steps.length-1,next));
    if (target>step && !validateCurrentStep()) return;
    if (target===4 && step<4 && (!propertyId || dirty)) {
      pendingStepRef.current=target;
      setAutoSaving(true);
      if (formRef.current && autoSaveButtonRef.current) {
        formRef.current.requestSubmit(autoSaveButtonRef.current);
      }
      return;
    }
    if(target===5)captureReview();
    setStep(target);
    window.scrollTo({top:0,behavior:"smooth"});
  };
  const errorSummary = Object.keys(visibleErrors).map((field) => propertyFieldLabels[field] ?? field);
  return <form ref={formRef} action={action} className="admin-property-form" noValidate onChange={(event) => {
    setDirty(true);
    const target = event.target;
    if ((target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) && target.name) {
      setVisibleErrors((current) => {
        if (!current[target.name]) return current;
        const next = { ...current };
        delete next[target.name];
        return next;
      });
    }
  }}>
    <input type="hidden" name="id" value={propertyId} />
    <input type="hidden" name="publication_status" value={currentStatus} />
    <input type="hidden" name="current_publication_status" value={currentStatus} />
    <button ref={autoSaveButtonRef} type="submit" name="intent" value="save" hidden tabIndex={-1} aria-hidden="true" />
    <ol className="admin-form-steps" aria-label="Etapas do cadastro">{steps.map((label,index)=><li key={label} data-active={index===step} data-done={index<step}><button type="button" onClick={()=>go(index)}><span>{index<step?<Check/>:index+1}</span>{label}</button></li>)}</ol>

    <section hidden={step!==0} className="admin-form-card"><header><p className="eyebrow">Etapa 1</p><h2>Dados básicos</h2></header><div className="admin-form-grid">
      <label className="span-2">Título*<input name="title" defaultValue={value(initial,"title")} maxLength={120}/>{error("title")}</label>
      <label>Código de referência<input name="reference_code" defaultValue={value(initial,"reference_code")} maxLength={40} placeholder="Gerado automaticamente"/><small>Deixe em branco para gerar pelo tipo do imóvel ou informe um código próprio.</small>{error("reference_code")}</label>
      <label>URL amigável<input name="slug" defaultValue={value(initial,"slug")} placeholder="Gerada pelo título" pattern="[a-z0-9]+(?:-[a-z0-9]+)*"/></label>
      <label>Tipo*<select name="property_type_id" value={propertyTypeId} onChange={event=>setPropertyTypeId(event.target.value)}><option value="">Selecione</option>{types.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>{error("property_type_id")}</label>
      <label>Categoria*<select name="category_id" defaultValue={value(initial,"category_id")}><option value="">Selecione</option>{categories.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>{error("category_id")}</label>
      <label>Finalidade*<select name="purpose" defaultValue={value(initial,"purpose")||"sale"}><option value="sale">Venda</option><option value="rent">Locação</option></select></label>
      <label>Modalidade*<select name="modality" defaultValue={value(initial,"modality")||"third_party"}><option value="third_party">Imóvel de terceiros</option><option value="launch">Lançamento imobiliário</option></select></label>
      <label className="span-2">Descrição*<textarea name="description" defaultValue={value(initial,"description")} rows={5}/>{error("description")}</label>
      <label className="span-2">Diferenciais<textarea name="differentials" defaultValue={value(initial,"differentials")} rows={3} placeholder="Destaques comerciais e diferenciais do imóvel"/></label>
    </div></section>

    <section hidden={step!==1} className="admin-form-card"><header><p className="eyebrow">Etapa 2</p><h2>Localização</h2></header><div className="admin-form-grid">
      <div className="span-2 admin-cep-field"><div className="admin-cep-row"><label>CEP
    <input
      name="postal_code"
      defaultValue={value(address,"postal_code")}
      inputMode="numeric"
      maxLength={9}
      placeholder="00000-000"
      onChange={(event)=>{
        const digits = event.currentTarget.value.replace(/\D/g,"").slice(0,8);
        event.currentTarget.value = digits.length > 5
          ? `${digits.slice(0,5)}-${digits.slice(5)}`
          : digits;

        cepRequest.current++;
        cepAbort.current?.abort();
        setCepMessage("");
        setCepLoading(false);


      }}
    />
    {error("postal_code")}
  </label>
<label>Número<input name="street_number" defaultValue={value(address,"street_number")}/></label>

  <button
    type="button"
    disabled={cepLoading || geocodeLoading}
    onClick={()=>void locateProperty()}
    className="admin-cep-button"
  >
    {cepLoading || geocodeLoading ? "Localizando..." : "Localizar"}
  </button>
  </div>{cepMessage&&<p role="status" className="admin-cep-message" data-success={cepMessage.startsWith("Endereço localizado")}>{cepMessage}</p>}
</div>
      <label className="span-2">Logradouro<input name="street" defaultValue={value(address,"street")}/></label>
      <label className="span-2">Complemento<input name="complement" defaultValue={value(address,"complement")}/></label><label>Bairro<input name="neighborhood" defaultValue={value(location,"neighborhood")}/></label>
      <label className="span-2">Cidade*<input name="city" defaultValue={value(location,"city")}/>{error("city")}</label><label>Estado*<input name="state" defaultValue={value(location,"state")||"PR"} maxLength={2}/>{error("state")}</label>
      <div className="admin-map-full">
  <PropertyLocationMap
    active={step===1}
    formRef={formRef}
    onLocationChange={()=>setDirty(true)}
    onSearchingChange={setGeocodeLoading}
  />
</div>
      <label>Latitude<input name="latitude" defaultValue={value(address,"latitude")} inputMode="decimal" placeholder="-23.000000"/>{error("latitude")}</label><label>Longitude<input name="longitude" defaultValue={value(address,"longitude")} inputMode="decimal" placeholder="-51.000000"/>{error("longitude")}</label>
      <label className="admin-check span-2"><input type="checkbox" name="show_public_address" defaultChecked={address?.show_public_address===true}/><span>Exibir o endereço completo publicamente</span><small>Desmarcado, o catálogo mostra apenas cidade e bairro.</small></label>
    </div></section>

    <section hidden={step!==2} className="admin-form-card"><header><p className="eyebrow">Etapa 3</p><h2>Características e informações</h2><p>Os campos são adaptados ao tipo de imóvel e só serão exibidos publicamente quando preenchidos.</p></header><div className="admin-form-grid compact">
      {!landType?<><label>Área privativa (m²)<input name="private_area" type="number" min="0" step="0.01" defaultValue={value(initial,"private_area")}/>{error("private_area")}</label><label>Área construída (m²)<input name="built_area" type="number" min="0" step="0.01" defaultValue={value(initial,"built_area")}/>{error("built_area")}</label></>:<><input type="hidden" name="private_area" value={value(initial,"private_area")}/><input type="hidden" name="built_area" value={value(initial,"built_area")}/></>}
      <label>Área total (m²)<input name="total_area" type="number" min="0" step="0.01" defaultValue={value(initial,"total_area")}/>{error("total_area")}</label><label>Área do terreno (m²)<input name="land_area" type="number" min="0" step="0.01" defaultValue={value(initial,"land_area")}/>{error("land_area")}</label>
      {(landType||["casa","sobrado","rural","galpao"].includes(selectedType?.slug??""))&&<><label>Frente (m)<input name="frontage" type="number" min="0" step="0.01" defaultValue={value(initial,"frontage")}/>{error("frontage")}</label><label>Profundidade (m)<input name="depth" type="number" min="0" step="0.01" defaultValue={value(initial,"depth")}/>{error("depth")}</label><label>Perfil do terreno<input name="terrain_profile" defaultValue={value(initial,"terrain_profile")} maxLength={80} placeholder="Ex.: plano, aclive, declive"/></label></>}
      {!landType?<><label>Dormitórios<input name="bedrooms" type="number" min="0" step="1" defaultValue={value(initial,"bedrooms")}/>{error("bedrooms")}</label><label>Suítes<input name="suites" type="number" min="0" step="1" defaultValue={value(initial,"suites")}/>{error("suites")}</label><label>Banheiros<input name="bathrooms" type="number" min="0" step="1" defaultValue={value(initial,"bathrooms")}/>{error("bathrooms")}</label><label>Lavabos<input name="half_bathrooms" type="number" min="0" step="1" defaultValue={value(initial,"half_bathrooms")}/>{error("half_bathrooms")}</label><label>Vagas<input name="parking_spaces" type="number" min="0" step="1" defaultValue={value(initial,"parking_spaces")}/>{error("parking_spaces")}</label></>:<>{["bedrooms","suites","bathrooms","half_bathrooms","parking_spaces"].map(name=><input key={name} type="hidden" name={name} value={value(initial,name)}/>)}</>}
      {verticalType&&<label>Andar<input name="floor_number" type="number" min="0" step="1" defaultValue={value(initial,"floor_number")}/>{error("floor_number")}</label>}
      <label>Condomínio/empreendimento<select name="development_id" defaultValue={value(initial,"development_id")}><option value="">Não vinculado</option>{developments.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><small>A descrição do empreendimento será usada em “Sobre o condomínio”.</small></label>
    </div>
    <div className="admin-feature-groups">{featureGroups.map(([section,label])=>{const items=applicableFeatures(section);return <fieldset className="admin-feature-fieldset" key={section}><legend>{label}</legend>{items.map(item=><label key={item.id}><input type="checkbox" name="feature_ids" value={item.id} defaultChecked={selectedFeatures.has(item.id)}/><span>{item.name}</span></label>)}<label className="admin-custom-feature">Opções adicionais<textarea name={`custom_${section==='room'?'rooms':section}`} rows={2} placeholder="Uma opção por linha"/></label></fieldset>})}</div>
    <div className="admin-form-grid compact admin-additional-information"><label>Mobilado?<select name="furnished" defaultValue={initial?.furnished===true?"yes":initial?.furnished===false?"no":"unknown"}><option value="unknown">Não informado</option><option value="yes">Sim</option><option value="no">Não</option></select></label><label>Escriturado?<select name="deeded" defaultValue={initial?.deeded===true?"yes":initial?.deeded===false?"no":"unknown"}><option value="unknown">Não informado</option><option value="yes">Sim</option><option value="no">Não</option></select></label><label>Averbado/registrado?<select name="registered" defaultValue={initial?.registered===true?"yes":initial?.registered===false?"no":"unknown"}><option value="unknown">Não informado</option><option value="yes">Sim</option><option value="no">Não</option></select></label><label className="span-2">Documentação e outras informações<textarea name="documentation_notes" rows={3} maxLength={1000} defaultValue={value(initial,"documentation_notes")}/></label><label className="span-2">Proximidades<textarea name="proximities" rows={4} defaultValue={((initial?.proximities as Array<{name:string;distance?:string}>|undefined)??[]).map(item=>`${item.name}${item.distance?` | ${item.distance}`:""}`).join("\n")} placeholder={'Uma por linha. Distância opcional após |\nEx.: Supermercado | 500 m'}/></label></div></section>

    <section hidden={step!==3} className="admin-form-card"><header><p className="eyebrow">Etapa 4</p><h2>Valores e condições</h2></header><div className="admin-form-grid compact">
      <label>Valor comercial (R$)<input name="price" type="number" min="0" step="0.01" defaultValue={value(initial,"price")}/>{error("price")}</label><label>Prefixo do valor<select name="price_prefix" defaultValue={value(initial,"price_prefix")}><option value="">Sem prefixo</option><option value="A partir de">A partir de</option><option value="Sob consulta">Sob consulta</option></select></label><label>Condomínio (R$)<input name="condominium_fee" type="number" min="0" step="0.01" defaultValue={value(terms,"condominium_fee")}/></label><label>IPTU (R$)<input name="property_tax" type="number" min="0" step="0.01" defaultValue={value(terms,"property_tax")}/></label>
      <label>Estágio/situação<input name="construction_stage" maxLength={80} defaultValue={value(initial,"construction_stage")} placeholder="Ex.: pronto para morar"/></label>
      <label>Disponibilidade*<select name="availability" defaultValue={value(initial,"availability")||"available"}><option value="available">Disponível</option><option value="reserved">Reservado</option><option value="sold">Vendido</option><option value="unavailable">Indisponível</option><option value="on_request">Sob consulta</option></select></label>
      <label className="admin-check"><input type="checkbox" name="accepts_financing" defaultChecked={terms?.accepts_financing===true}/><span>Aceita financiamento</span></label><label className="admin-check"><input type="checkbox" name="accepts_exchange" defaultChecked={terms?.accepts_exchange===true}/><span>Aceita permuta</span></label>
      <label className="span-2">Observações comerciais<textarea name="commercial_notes" defaultValue={value(terms,"notes")} rows={3}/></label><label className="admin-check"><input type="checkbox" name="terms_public" defaultChecked={terms?.is_public===true}/><span>Exibir condições publicamente</span></label>
    </div></section>

    <section hidden={step!==4} className="admin-form-card"><header><p className="eyebrow">Etapa 5</p><h2>Mídias</h2></header>{propertyId?<PropertyMediaManager propertyId={propertyId} initialMedia={(initial?.media as never[])??[]} initialVideos={(initial?.videos as never[])??[]} onSummaryChange={updateMediaSummary}/>:<div className="admin-media-placeholder"><ImageIcon/><strong>Não foi possível preparar o envio de mídias</strong><p>Use Próxima novamente para tentar salvar o rascunho sem perder os dados preenchidos.</p></div>}</section>

    <section hidden={step!==5} className="admin-form-card"><header><p className="eyebrow">Etapa 6</p><h2>Revisão e publicação</h2></header><div className="admin-review-status"><span className="admin-status-pill" data-status={currentStatus}>{currentStatus==="published"?"Publicado":currentStatus==="archived"?"Arquivado":currentStatus==="review"?"Em revisão":"Rascunho"}</span><p>A publicação exige uma ação explícita. Revise os dados e use os atalhos para corrigir cada seção.</p></div><div className="admin-review-grid">
      <ReviewSection title="Identificação" step={0} go={go}><strong>{review.title||value(initial,"title")||"Sem título"}</strong><span>Ref. {review.reference||value(initial,"reference_code")||"—"}</span><span>{review.category} · {review.type}</span><span>{review.purpose} · {review.modality}</span></ReviewSection>
      <ReviewSection title="Descrição e diferenciais" step={0} go={go}><p>{review.description}</p><span>{review.differentials}</span></ReviewSection>
      <ReviewSection title="Localização" step={1} go={go}><span>{review.location}</span><small>{address?.show_public_address===true?"Endereço completo autorizado":"Somente cidade e bairro no site"}</small></ReviewSection>
      <ReviewSection title="Características e metragens" step={2} go={go}><span>{review.areas}</span><span>{review.rooms}</span></ReviewSection>
      <ReviewSection title="Valores e disponibilidade" step={3} go={go}><strong>{review.price}</strong><span>{review.availability}</span></ReviewSection>
      <ReviewSection title="Mídias" step={4} go={go}><span>{quantityLabel(mediaSummary.photos,"fotografia","fotografias")} · {quantityLabel(mediaSummary.plans,"planta","plantas")}</span><strong>{quantityLabel(mediaSummary.publicPhotos,"fotografia autorizada","fotografias autorizadas")} · {quantityLabel(mediaSummary.publicPlans,"planta autorizada","plantas autorizadas")} para publicação</strong><span>{quantityLabel(mediaSummary.videos,"vídeo ou tour","vídeos ou tours")}</span><small>{mediaSummary.hasCover?"Fotografia de capa definida":"Sem fotografia de capa"}</small></ReviewSection>
    </div></section>

    {(state.message||navigationMessage)&&<div className={state.ok&&!navigationMessage?"admin-form-success admin-form-feedback":"admin-form-error admin-form-feedback"} role={state.ok&&!navigationMessage?"status":"alert"} aria-live="polite"><strong>{navigationMessage||state.message}</strong>{errorSummary.length>0&&<span>Verifique: {errorSummary.join(", ")}.</span>}</div>}

    <footer className="admin-form-actions"><Link href="/admin/imoveis">Cancelar</Link><div>{step>0&&<button type="button" className="secondary" onClick={()=>go(step-1)} disabled={pending||autoSaving}><ChevronLeft/>Anterior</button>}{step<steps.length-1?<button type="button" onClick={()=>go(step+1)} disabled={pending||autoSaving}>{autoSaving?"Salvando rascunho...":"Próxima"}{!autoSaving&&<ChevronRight/>}</button>:<div className="admin-publication-actions"><div className="admin-publication-primary"><button type="submit" name="intent" value="draft" className="secondary" disabled={pending}><Save/>{pending?"Processando...":"Salvar como rascunho"}</button>{propertyId&&<Link className="admin-preview-action" href={`/admin/imoveis/${propertyId}/visualizar`} aria-disabled={pending}><Eye/>Visualizar anúncio</Link>}{currentStatus==="published"?<button type="submit" name="intent" value="draft" className="warning" disabled={pending}><Undo2/>{pending?"Despublicando...":"Despublicar"}</button>:<button type="submit" name="intent" value="published" className="publish" disabled={pending}><Send/>{pending?"Publicando...":"Publicar imóvel"}</button>}</div><div className="admin-archive-action"><span>Zona de arquivamento</span><button type="submit" name="intent" value="archived" className="danger" disabled={pending} onClick={event=>{if(!confirm("Arquivar este imóvel?"))event.preventDefault();}}><Archive/>{pending?"Processando...":"Arquivar"}</button></div></div>}</div></footer>
  </form>;
}

function ReviewSection({title,step,go,children}:{title:string;step:number;go:(step:number)=>void;children:ReactNode}) { return <section><header><h3>{title}</h3><button type="button" onClick={()=>go(step)}>Corrigir</button></header><div>{children}</div></section>; }
