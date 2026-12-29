export const PROVIDERS_CONFIG = [
  {
    id: 'gemini',
    name: 'Gemini',
    model: 'gemini-3.5-flash-lite',
    isNative: true,
    url: (apiKey, model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    model: 'openrouter/free',
    isNative: false,
    url: () => 'https://openrouter.ai/api/v1/chat/completions',
  },
  {
    id: 'mistral',
    name: 'Mistral',
    model: 'mistral-small-latest',
    isNative: false,
    url: () => 'https://api.mistral.ai/v1/chat/completions',
  },
  {
    id: 'github',
    name: 'GitHub Models',
    model: 'openai/gpt-4o-mini',
    isNative: false,
    url: () => 'https://models.inference.ai.azure.com/chat/completions',
  },
  {
    id: 'sambanova',
    name: 'SambaNova',
    model: 'gpt-oss-120b',
    isNative: false,
    url: () => 'https://api.sambanova.ai/v1/chat/completions',
  },
  {
    id: 'groq',
    name: 'Groq',
    model: 'qwen/qwen3-27b',
    isNative: false,
    url: () => 'https://api.groq.com/openai/v1/chat/completions',
  },
];

export function getStoredProviders() {
  const defaultState = PROVIDERS_CONFIG.reduce((acc, p) => {
    acc[p.id] = { enabled: false, apiKey: '', model: p.model };
    return acc;
  }, {});

  try {
    const stored = localStorage.getItem('yarbis_providers');
    if (stored) {
      const parsed = JSON.parse(stored);
      return { ...defaultState, ...parsed };
    }
  } catch (e) {
    console.error('Error reading providers from localStorage', e);
  }
  return defaultState;
}

export function saveStoredProviders(providers) {
  try {
    localStorage.setItem('yarbis_providers', JSON.stringify(providers));
  } catch (e) {
    console.error('Error saving providers to localStorage', e);
  }
}

export function getStoredUserNotes() {
  try {
    return localStorage.getItem('yarbis_user_notes') || 'Eres Yarbis, un asistente personal inteligente, amigable y servicial, altamente eficiente y directo en español.';
  } catch (e) {
    return 'Eres Yarbis, un asistente personal inteligente, amigable y servicial.';
  }
}

export function saveStoredUserNotes(notes) {
  try {
    localStorage.setItem('yarbis_user_notes', notes);
  } catch (e) {
    console.error('Error saving user notes', e);
  }
}

export async function callAIWithRouter(messages) {
  const providersState = getStoredProviders();
  
  const activeProviders = PROVIDERS_CONFIG.filter(p => {
    const st = providersState[p.id];
    return st && st.enabled && st.apiKey && st.apiKey.trim() !== '';
  });

  if (activeProviders.length === 0) {
    throw new Error('No hay ningún proveedor de IA activo o con API Key configurada. Por favor, ve a Ajustes.');
  }

  let lastIndex = 0;
  try {
    const storedIndex = localStorage.getItem('yarbis_last_provider_index');
    if (storedIndex !== null) {
      lastIndex = parseInt(storedIndex, 10);
      if (isNaN(lastIndex)) lastIndex = 0;
    }
  } catch (e) {
    lastIndex = 0;
  }

  let orderedProviders = [];
  for (let i = 0; i < activeProviders.length; i++) {
    const idx = (lastIndex + i) % activeProviders.length;
    orderedProviders.push(activeProviders[idx]);
  }

  const userNotes = getStoredUserNotes();

  const formattedMessages = [
    { role: 'system', content: userNotes },
    ...messages.slice(-6)
  ];

  let lastError = null;

  for (let i = 0; i < orderedProviders.length; i++) {
    const provider = orderedProviders[i];
    const st = providersState[provider.id];
    const apiKey = st.apiKey.trim();
    const modelToUse = st.model || provider.model;

    try {
      const responseText = await executeProviderRequest(provider, apiKey, modelToUse, formattedMessages);
      
      const nextGlobalIndex = (activeProviders.findIndex(p => p.id === provider.id) + 1) % activeProviders.length;
      try {
        localStorage.setItem('yarbis_last_provider_index', nextGlobalIndex.toString());
      } catch (e) {}

      return {
        text: responseText,
        providerName: provider.name,
        modelUsed: modelToUse
      };
    } catch (err) {
      console.warn(`Proveedor ${provider.name} falló:`, err.message);
      lastError = err;
    }
  }

  throw new Error(`Todos los proveedores activos fallaron. Último error: ${lastError ? lastError.message : 'Desconocido'}`);
}

async function executeProviderRequest(provider, apiKey, model, messages) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    if (provider.isNative) {
      const contents = messages.filter(m => m.role !== 'system').map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));

      const systemMsg = messages.find(m => m.role === 'system');
      const bodyPayload = { contents };
      if (systemMsg) {
        bodyPayload.system_instruction = {
          parts: [{ text: systemMsg.content }]
        };
      }

      const res = await fetch(provider.url(apiKey, model), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini HTTP ${res.status}: ${errText}`);
      }

      const data = await res.json();
      const candidate = data.candidates?.[0];
      if (!candidate || !candidate.content?.parts?.[0]?.text) {
        throw new Error('Respuesta vacía o inválida de Gemini');
      }
      return candidate.content.parts[0].text;

    } else {
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      };

      if (provider.id === 'openrouter') {
        headers['HTTP-Referer'] = window.location.origin;
        headers['X-Title'] = 'Yarbis Personal Assistant';
      }

      const bodyPayload = {
        model: model,
        messages: messages,
        temperature: 0.7
      };

      const res = await fetch(provider.url(), {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPayload),
        signal: controller.signal
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`${provider.name} HTTP ${res.status}: ${errText}`);
      }

      const data = await res.json();
      const answer = data.choices?.[0]?.message?.content;
      if (!answer) {
        throw new Error(`Respuesta vacía o inválida de ${provider.name}`);
      }
      return answer;
    }
  } finally {
    clearTimeout(timeoutId);
  }
}
