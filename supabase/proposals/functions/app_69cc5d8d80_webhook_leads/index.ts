import { createClient } from 'npm:@supabase/supabase-js@2';
import { readWebhookLeadsSecret } from './secret-key.ts';

Deno.serve(async (req: Request) => {
  const requestId = crypto.randomUUID();
  console.log(JSON.stringify({ requestId, method: req.method, url: req.url, timestamp: new Date().toISOString() }));

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    console.log(JSON.stringify({ requestId, error: 'Invalid JSON body' }));
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }

  console.log(JSON.stringify({ requestId, action: 'received_lead', body_keys: Object.keys(body) }));

  // Extract lead data - flexible field mapping for GPTMaker
  const nome = body.nome || body.name || body.full_name || body.cliente || '';
  const email = body.email || body.e_mail || '';
  const telefone = body.telefone || body.phone || body.whatsapp || body.cel || '';
  const origem = body.origem || body.source || body.canal || 'GPTMaker';
  const canal = body.canal || body.channel || 'Chatbot';
  const resumo = body.resumo || body.summary || body.mensagem || body.message || '';
  const observacoes = body.observacoes || body.notes || body.obs || '';

  if (!nome && !email && !telefone) {
    console.log(JSON.stringify({ requestId, error: 'No lead identification provided' }));
    return new Response(JSON.stringify({ error: 'At least one of nome, email, or telefone is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }

  // Initialize Supabase client with an exclusive modern secret key
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = readWebhookLeadsSecret((name) => Deno.env.get(name));
  const supabase = createClient(supabaseUrl, supabaseKey);

  // Insert lead into the leads table
  const { data, error } = await supabase
    .from('app_69cc5d8d80_leads')
    .insert({
      nome,
      email,
      telefone,
      origem,
      canal,
      resumo,
      observacoes,
      status: 'novo',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select('id, nome, email, telefone, status, created_at')
    .single();

  if (error) {
    console.log(JSON.stringify({ requestId, error: 'Database insert failed', details: error }));
    return new Response(JSON.stringify({ error: 'Failed to create lead', details: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }

  console.log(JSON.stringify({ requestId, action: 'lead_created', lead_id: data.id }));

  return new Response(JSON.stringify({
    success: true,
    message: 'Lead criado com sucesso',
    lead: data
  }), {
    status: 201,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  });
});
