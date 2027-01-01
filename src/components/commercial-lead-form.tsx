"use client";

import Link from "next/link";
import Image from "next/image";
import { Mail, MessageCircle, Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { CommercialField, CommercialPurpose } from "@/lib/commercial-lead";
import type { ProfessionalProfile } from "@/lib/professional-profile";

type PropertyContext = { id: string; title: string; reference: string; isLaunch: boolean };
type State = "idle" | "sending" | "success" | "error" | "unavailable";
type Props = { property?: PropertyContext; priceLabel?: string; variant?: "light" | "dark"; professional?: ProfessionalProfile };
type Delivery = "site" | "whatsapp" | "email";

const DEFAULT_PROPERTY_MESSAGE = "Olá! Gostaria de receber mais informações sobre este imóvel e verificar a disponibilidade para uma visita.";
const PURPOSE_LABELS: Record<CommercialPurpose, string> = {
  "property-interest": "Receber informações do imóvel", visit: "Agendar uma visita", launch: "Interesse em lançamento",
  buy: "Comprar um imóvel", invest: "Investir em imóveis", sell: "Vender meu imóvel", general: "Outro assunto comercial"
};

export function CommercialLeadForm({ property, priceLabel, variant = "light", professional }: Props) {
  const startedAt = useRef<number | null>(null);
  const submissionId = useRef<string | null>(null);
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");
  const [fields, setFields] = useState<Partial<Record<CommercialField, string>>>({});
  const [currentProfessional, setCurrentProfessional] = useState(professional);
  useEffect(() => {
    if (professional) return;
    fetch("/api/professional-profile").then(response => response.ok ? response.json() : null).then(data => { if (data) setCurrentProfessional(data); }).catch(() => undefined);
  }, [professional]);
  const defaultPurpose: CommercialPurpose = property?.isLaunch ? "launch" : property ? "property-interest" : "buy";
  const professionalName = currentProfessional?.name ?? "Heber Reis";
  const professionalEmail = currentProfessional?.email ?? "heber.reis@yahoo.com.br";
  const whatsappNumber = currentProfessional?.whatsapp ?? "5544999569637";
  const whatsappLabel = whatsappNumber.startsWith("55") ? `(${whatsappNumber.slice(2,4)}) ${whatsappNumber.slice(4,9)}-${whatsappNumber.slice(9)}` : whatsappNumber;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "sending" || state === "success") return;
    setState("sending"); setMessage(""); setFields({});
    const formElement = event.currentTarget;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const delivery = (submitter?.value ?? "site") as Delivery;
    submissionId.current ??= crypto.randomUUID();
    const form = new FormData(formElement);
    const query = new URLSearchParams(window.location.search);
    const payload = {
      submission_id: submissionId.current,
      name: form.get("name"), phone: form.get("phone"), email: form.get("email"), message: form.get("message"),
      purpose: form.get("purpose"), ...(property ? { property_id: property.id } : {}),
      page_path: window.location.pathname,
      utm_source: query.get("utm_source") ?? undefined, utm_medium: query.get("utm_medium") ?? undefined,
      utm_campaign: query.get("utm_campaign") ?? undefined, utm_content: query.get("utm_content") ?? undefined,
      utm_term: query.get("utm_term") ?? undefined,
      consent: form.get("consent") === "on", consent_text_version: "commercial-lead-v1",
      website: form.get("website"), form_started_at: startedAt.current ?? Date.now()
    };
    const customerMessage = String(form.get("message") || DEFAULT_PROPERTY_MESSAGE);
    const context = property ? `\n\nImóvel: ${property.title}\nReferência: ${property.reference}` : "";
    const continueInSelectedChannel = (registered: boolean) => {
      if (delivery === "whatsapp") {
        setState(registered ? "success" : "idle");
        setMessage(registered ? "Solicitação registrada. Abrindo o WhatsApp..." : "Abrindo o WhatsApp para continuar o atendimento...");
        window.location.assign(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(customerMessage + context)}`);
        return true;
      }
      if (delivery === "email") {
        setState(registered ? "success" : "idle");
        setMessage(registered ? "Solicitação registrada. Abrindo seu aplicativo de e-mail..." : "Abrindo seu aplicativo de e-mail para continuar o atendimento...");
        window.location.assign(`mailto:${professionalEmail}?subject=${encodeURIComponent(property ? `Interesse no imóvel ${property.reference}` : "Contato pelo site")}&body=${encodeURIComponent(customerMessage + context)}`);
        return true;
      }
      return false;
    };
    try {
      const response = await fetch("/api/commercial-leads", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      const result = await response.json() as { status: State | "validation_error"; message?: string; fields?: Partial<Record<CommercialField, string>> };
      if (response.ok && result.status === "success") {
        submissionId.current = null; startedAt.current = null;
        if (continueInSelectedChannel(true)) return;
        setState("success"); setMessage("Recebemos sua solicitação. Heber Reis entrará em contato.");
        formElement.reset();
        return;
      }
      if (result.status === "validation_error") setFields(result.fields ?? {});
      if (result.status === "unavailable" && continueInSelectedChannel(false)) return;
      setState(result.status === "unavailable" ? "unavailable" : "error");
      setMessage(result.message ?? result.fields?.form ?? "Revise os campos indicados.");
    } catch {
      if (continueInSelectedChannel(false)) return;
      setState("unavailable");
      setMessage("Não foi possível registrar sua solicitação. Tente novamente em instantes.");
    }
  }

  function rearmAfterSuccess() {
    if (state !== "success") return;
    setState("idle"); setMessage(""); setFields({});
    startedAt.current = Date.now(); submissionId.current = crypto.randomUUID();
  }

  return <>{property && priceLabel && <section className="property-sidebar-price" aria-label="Valor do imóvel"><span>Valor do imóvel</span><strong>{priceLabel}</strong></section>}<form className={`commercial-lead-form ${property ? "is-property-inquiry" : ""} ${variant === "dark" ? "is-dark" : ""}`} onFocusCapture={() => { startedAt.current ??= Date.now(); submissionId.current ??= crypto.randomUUID(); }} onChangeCapture={rearmAfterSuccess} onSubmit={submit} noValidate aria-busy={state === "sending"}>
    {property ? <>
      <div className="property-agent"><span className={`property-agent-mark${currentProfessional?.photoUrl ? " has-photo" : ""}`}>{currentProfessional?.photoUrl ? <Image src={currentProfessional.photoUrl} alt={`Foto de ${professionalName}`} fill sizes="72px" unoptimized /> : <span aria-hidden="true">HR</span>}</span><div><strong>{professionalName}</strong><span>{currentProfessional?.title ?? "Corretor de Imóveis"}</span><small>{currentProfessional?.creci ?? "CRECI-PR 55693-F"}</small></div></div>
      <div className="property-agent-contacts"><a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer"><MessageCircle /> {whatsappLabel}</a><a href={`mailto:${professionalEmail}`}><Mail /> {professionalEmail}</a></div>
      <p className="property-inquiry-reference">Atendimento sobre o imóvel <strong>Ref. {property.reference}</strong></p>
    </> : <div className="commercial-form-heading"><p className="eyebrow">Contato comercial</p><h3>Como posso ajudar?</h3></div>}
    <label>Nome<input name="name" autoComplete="name" maxLength={120} aria-invalid={Boolean(fields.name)} required />{fields.name && <small>{fields.name}</small>}</label>
    {property ? <><label>Telefone<input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(44) 99999-9999" aria-invalid={Boolean(fields.phone)} required />{fields.phone && <small>{fields.phone}</small>}</label><label>E-mail<input name="email" type="email" autoComplete="email" maxLength={254} aria-invalid={Boolean(fields.email)} />{fields.email && <small>{fields.email}</small>}</label><input name="purpose" type="hidden" value={defaultPurpose} /></> : <><div className="commercial-form-row"><label>Telefone<input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(44) 99999-9999" aria-invalid={Boolean(fields.phone)} required />{fields.phone && <small>{fields.phone}</small>}</label><label>E-mail <span>(opcional)</span><input name="email" type="email" autoComplete="email" maxLength={254} aria-invalid={Boolean(fields.email)} />{fields.email && <small>{fields.email}</small>}</label></div><label>Finalidade<select name="purpose" defaultValue={defaultPurpose} aria-invalid={Boolean(fields.purpose)}>{(["buy", "invest", "sell", "general"] as CommercialPurpose[]).map((item) => <option value={item} key={item}>{PURPOSE_LABELS[item]}</option>)}</select>{fields.purpose && <small>{fields.purpose}</small>}</label></>}
    <label>Mensagem {!property && <span>(opcional)</span>}<textarea name="message" rows={property ? 4 : 3} maxLength={800} defaultValue={property ? DEFAULT_PROPERTY_MESSAGE : ""} aria-invalid={Boolean(fields.message)} />{fields.message && <small>{fields.message}</small>}</label>
    <label className="commercial-consent"><input name="consent" type="checkbox" required /><span>{property ? <>Estou ciente da <Link href="/politica-de-privacidade" target="_blank">Política de Privacidade</Link> e autorizo o uso destes dados para atendimento imobiliário.</> : <>Autorizo o uso destes dados exclusivamente para atendimento imobiliário. Não serão exibidos publicamente.</>}</span></label>
    {fields.consent && <small className="commercial-field-error">{fields.consent}</small>}
    <label className="commercial-honeypot" aria-hidden="true">Não preencha<input name="website" tabIndex={-1} autoComplete="off" /></label>
    <button type="submit" name="delivery" value={property ? "whatsapp" : "site"} disabled={state === "sending" || state === "success"}>{property ? <MessageCircle /> : <Send />}{state === "sending" ? property ? "Registrando atendimento..." : "Enviando..." : state === "success" ? "Solicitação enviada" : property ? "Enviar por WhatsApp" : "Enviar solicitação"}</button>
    {property && professionalEmail && <button className="commercial-email-submit" type="submit" name="delivery" value="email" disabled={state === "sending" || state === "success"}>Ou enviar por e-mail</button>}
    {message && <p className="commercial-form-status" data-state={state} role={state === "success" ? "status" : "alert"}>{message}</p>}
  </form></>;
}
