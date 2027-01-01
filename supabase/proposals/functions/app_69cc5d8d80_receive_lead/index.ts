import { createClient } from 'npm:@supabase/supabase-js@2';
import { readGptMakerReceiverSecret } from './secret-key.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

async function buscarMensagensGPTMaker(
  interactionId: string,
  token: string
) {
  try {
    const response = await fetch(
      `https://api.gptmaker.ai/v2/interaction/${interactionId}/messages`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      console.error(
        'Erro ao buscar mensagens GPTMaker:',
        await response.text()
      );

      return '';
    }

    const data = await response.json();

    console.log(
      JSON.stringify({
        mensagens_gptmaker: data,
      })
    );

    const mensagens = Array.isArray(data)
      ? data
      : data.data || [];

    if (!Array.isArray(mensagens)) {
      return '';
    }

    const conversa = mensagens

      // remove system
      .filter((msg: any) => {
        return msg.role !== 'system';
      })

      // remove vazias
      .filter((msg: any) => {
        return (
          msg.text &&
          msg.text.trim() !== ''
        );
      })

      // ordena
      .sort(
        (a: any, b: any) =>
          a.sequence - b.sequence
      )

      // formata
      .map((msg: any) => {
        const autor =
          msg.role === 'assistant'
            ? 'IA'
            : 'Cliente';

        return `${autor}: ${msg.text}`;
      })

      .join('\n\n');

    return conversa;
  } catch (error) {
    console.error(
      JSON.stringify({
        erro_buscar_mensagens: error,
      })
    );

    return '';
  }
}

function gerarResumoInteligente(
  conversa: string,
  nome: string
) {
  if (!conversa || conversa.trim() === '') {
    return `Cliente ${nome} entrou em contato via WhatsApp.`;
  }

  const linhas = conversa.split('\n');

  const mensagensCliente = linhas
    .filter((l: string) =>
      l.toLowerCase().includes('cliente:')
    )
    .map((l: string) =>
      l.replace('Cliente:', '').trim()
    )
    .filter(Boolean);

  const principaisMensagens =
    mensagensCliente.slice(-6).join(' ');

  let resumo =
    `Cliente ${nome} entrou em contato via WhatsApp interessado em imóveis. ` +
    `Principais pontos mencionados: ${principaisMensagens}`;

  const textoLower =
    principaisMensagens.toLowerCase();

  if (textoLower.includes('financiamento')) {
    resumo +=
      ' Cliente demonstrou interesse em financiamento.';
  }

  if (
    textoLower.includes('investimento')
  ) {
    resumo +=
      ' Perfil com foco em investimento imobiliário.';
  }

  if (
    textoLower.includes('morar') ||
    textoLower.includes('moradia')
  ) {
    resumo +=
      ' Busca imóvel para moradia.';
  }

  if (
    textoLower.includes('visita') ||
    textoLower.includes('conhecer')
  ) {
    resumo +=
      ' Demonstrou interesse em visita.';
  }

  return resumo.slice(0, 3000);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  try {
    const body = await req.json();

    console.log(
      JSON.stringify({
        body_recebido: body,
      })
    );

    const nome =
      body.name || 'Sem nome';

    const canal =
      body.channel || 'GPTMaker';

    const interactionId =
      body.interactionId || '';

    const recipientRaw =
      body.recipient || '';

    const telefone =
      recipientRaw.startsWith('55')
        ? recipientRaw.slice(2)
        : recipientRaw;

    const supabaseUrl =
      Deno.env.get('SUPABASE_URL')!;

    const supabaseKey =
      readGptMakerReceiverSecret(
        (name) => Deno.env.get(name)
      );

    const gptMakerToken =
      Deno.env.get('GPTMAKER_TOKEN')!;

    const supabase = createClient(
      supabaseUrl,
      supabaseKey
    );

    const TABLE_LEADS =
      'app_69cc5d8d80_leads';

    const TABLE_HISTORY =
      'app_69cc5d8d80_lead_history';

    const now =
      new Date().toISOString();

    // BUSCA CONVERSA
    const conversa =
      interactionId && gptMakerToken
        ? await buscarMensagensGPTMaker(
            interactionId,
            gptMakerToken
          )
        : '';

    // GERA RESUMO
    const resumo =
      gerarResumoInteligente(
        conversa,
        nome
      );

    // VERIFICA LEAD EXISTENTE
    const { data: existingLead } =
      await supabase
        .from(TABLE_LEADS)
        .select('*')
        .eq('telefone', telefone)
        .maybeSingle();

    // ATUALIZA LEAD
    if (existingLead) {
      await supabase
        .from(TABLE_LEADS)
        .update({
          resumo,
          updated_at: now,
        })
        .eq('id', existingLead.id);

      return new Response(
        JSON.stringify({
          success: true,
          updated: true,
        }),
        {
          headers: {
            ...corsHeaders,
            'Content-Type':
              'application/json',
          },
        }
      );
    }

    // CRIA LEAD
    const { data: lead, error } =
      await supabase
        .from(TABLE_LEADS)
        .insert({
          nome,
          telefone,
          canal,
          status: 'novo',
          resumo,
          created_at: now,
          updated_at: now,
        })
        .select()
        .single();

    if (error) {
      console.error(
        JSON.stringify({
          erro_supabase: error,
        })
      );

      return new Response(
        JSON.stringify({
          error: error.message,
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            'Content-Type':
              'application/json',
          },
        }
      );
    }

    // HISTÓRICO
    await supabase
      .from(TABLE_HISTORY)
      .insert({
        lead_id: lead.id,
        action: 'criado',
        description:
          'Lead criado automaticamente',
        created_at: now,
      });

    // A notificação é responsabilidade exclusiva do trigger telegram-alert -> hyper-api.
    // Não adicionar um segundo envio nesta função.

    return new Response(
      JSON.stringify({
        success: true,
        lead,
        resumo,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type':
            'application/json',
        },
      }
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        erro_geral: error,
      })
    );

    return new Response(
      JSON.stringify({
        error:
          'Erro interno no servidor',
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type':
            'application/json',
        },
      }
    );
  }
});
