export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY não configurada na Vercel.' });
  }

  try {
    const { imageBase64, mimeType = 'image/jpeg', vacinasExistentes = [] } = req.body || {};
    if (!imageBase64) {
      return res.status(400).json({ error: 'Imagem não enviada.' });
    }

    const listaNomes = vacinasExistentes.join(', ');
    const prompt = `Você é um especialista em leitura de cadernetas de vacinação brasileiras (inclusive letra manuscrita e tabelas).
Analise a imagem enviada e extraia TODAS as vacinas que possuam alguma dose preenchida (data, lote ou unidade preenchidos). Ignore quadros completamente em branco.

Lista de vacinas já cadastradas no app: [${listaNomes}].
Sempre que possível, use exatamente o nome correspondente dessa lista em "vacina_nome".

Retorne APENAS um JSON válido neste formato exato:
{
  "registros": [
    {
      "vacina_nome": "Nome da vacina",
      "dose_nome": "Ex: Dose única, 1ª Dose, 2ª Dose, 3ª Dose, Reforço",
      "data_aplicacao": "YYYY-MM-DD ou vazio se não houver",
      "lote": "Código do lote ou vazio",
      "unidade": "UBS, Clínica, ou nome da unidade se houver",
      "data_proxima": "YYYY-MM-DD ou vazio",
      "obs": "Outras informações úteis daquela dose (ex: Lab/Produt, validade) ou vazio"
    }
  ]
}

Regras:
- Converta datas como "11/02/26" ou "30/03/26" para "2026-02-11" e "2026-03-30".
- Se a unidade começar com UBS ou USF, retorne apenas "UBS".
- Se um campo não estiver legível ou não existir, deixe como string vazia "".
- Não invente dados.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: imageBase64 } }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json'
          }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: data?.error?.message || 'Erro na API do Gemini.' });
    }

    const bruto = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{"registros":[]}';
    const limpo = bruto.replace(/```json|```/gi, '').trim();
    const parsed = JSON.parse(limpo);
    return res.status(200).json({ registros: Array.isArray(parsed.registros) ? parsed.registros : [] });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Erro ao processar imagem.' });
  }
}
