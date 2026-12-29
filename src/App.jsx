import React, { useState, useEffect } from 'react';
import { Bot, Send, Mic, Volume2, VolumeX, Settings as SettingsIcon, Trash2, Cpu, CheckCircle2, User, Sparkles } from 'lucide-react';
import { PROVIDERS_CONFIG, getStoredProviders, saveStoredProviders, getStoredUserNotes, saveStoredUserNotes, callAIWithRouter } from './lib/aiRouter';

export default function App() {
  const [activeTab, setActiveTab] = useState('chat');
  const [messages, setMessages] = useState(() => {
    try { const s = localStorage.getItem('yarbis_chat_history'); if (s) return JSON.parse(s); } catch(e){}
    return [{ role: 'assistant', content: '¡Hola! Soy <strong>Yarbis</strong>, tu asistente personal.', provider: 'Yarbis', model: 'core' }];
  });
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [providers, setProviders] = useState(getStoredProviders());
  const [userNotes, setUserNotes] = useState(getStoredUserNotes());
  const [saveStatus, setSaveStatus] = useState('');

  useEffect(() => { try { localStorage.setItem('yarbis_chat_history', JSON.stringify(messages)); } catch(e){} }, [messages]);

  const speakText = (text) => {
    if (!voiceEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[*_`#]/g, ''));
    u.lang = 'es-ES';
    window.speechSynthesis.speak(u);
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!inputMessage.trim() || isLoading) return;
    const txt = inputMessage.trim();
    setInputMessage('');
    const nextMsgs = [...messages, { role: 'user', content: txt }];
    setMessages(nextMsgs);
    setIsLoading(true);

    try {
      const res = await callAIWithRouter(nextMsgs);
      setMessages(prev => [...prev, { role: 'assistant', content: res.text, provider: res.providerName, model: res.modelUsed }]);
      speakText(res.text);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: `⚠️ ${err.message}`, provider: 'Sistema', model: 'error' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden">
      <header className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800 shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white"><Bot className="w-5 h-5" /></div>
          <div>
            <h1 className="font-bold text-base flex items-center gap-2">Yarbis <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400">v1.0</span></h1>
            <p className="text-xs text-slate-400">Asistente personal</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button onClick={() => setVoiceEnabled(!voiceEnabled)} className={`p-2 rounded-lg text-xs ${voiceEnabled ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button onClick={() => setActiveTab('chat')} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${activeTab === 'chat' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'}`}>Chat</button>
          <button onClick={() => setActiveTab('settings')} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${activeTab === 'settings' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'}`}>Ajustes</button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {activeTab === 'chat' ? (
          <div className="flex-1 flex flex-col h-full bg-slate-950">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((m, i) => (
                <div key={i} className={`flex items-start space-x-3 max-w-3xl mx-auto ${m.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-indigo-600' : 'bg-blue-600'} text-white`}>
                    {m.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div className={`flex flex-col space-y-1 max-w-[85%] ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`p-4 rounded-2xl text-sm leading-relaxed ${m.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-slate-900 text-slate-100 border border-slate-800 rounded-tl-none'}`}>
                      {m.content}
                    </div>
                    {m.role === 'assistant' && m.provider && (
                      <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-900/80 border border-slate-800 text-[10px] text-slate-400">
                        <Cpu className="w-3 h-3 text-blue-400" /> <span>{m.provider}</span> • <span className="font-mono">{m.model}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex items-start space-x-3 max-w-3xl mx-auto">
                  <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0"><Bot className="w-4 h-4" /></div>
                  <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-slate-400 text-sm">Pensando...</div>
                </div>
              )}
            </div>
            <div className="p-4 bg-slate-900 border-t border-slate-800 shrink-0">
              <div className="max-w-3xl mx-auto flex items-center gap-2">
                <button onClick={() => setMessages([{ role: 'assistant', content: 'Historial limpio.', provider: 'Yarbis', model: 'core' }])} className="p-2.5 rounded-xl bg-slate-800 text-slate-400 border border-slate-700"><Trash2 className="w-5 h-5" /></button>
                <form onSubmit={handleSend} className="flex-1 flex items-center gap-2">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="Escribe un mensaje a Yarbis..."
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                  <button type="submit" disabled={!inputMessage.trim() || isLoading} className="px-4 py-3 rounded-xl bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50">
                    <Send className="w-5 h-5" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col h-full bg-slate-950 overflow-y-auto p-4 sm:p-8">
            <div className="max-w-3xl mx-auto w-full space-y-8 pb-12">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-xl font-bold flex items-center gap-2"><SettingsIcon className="w-6 h-6 text-blue-500" /> Ajustes y Proveedores</h2>
                <p className="text-sm text-slate-400">Guarda tus API Keys en localStorage.</p>
              </div>
              {saveStatus && <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex items-center gap-2"><CheckCircle2 className="w-5 h-5" /> <span>{saveStatus}</span></div>}
              <form onSubmit={(e) => { e.preventDefault(); saveStoredProviders(providers); saveStoredUserNotes(userNotes); setSaveStatus('¡Guardado!'); setTimeout(() => setSaveStatus(''), 3000); }} className="space-y-8">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                  <label className="text-sm font-semibold flex items-center gap-2"><User className="w-4 h-4 text-blue-400" /> Perfil / Notas del Usuario (System Prompt)</label>
                  <textarea value={userNotes} onChange={(e) => setUserNotes(e.target.value)} rows={3} className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm font-mono" />
                </div>
                <div className="space-y-4">
                  <h3 className="text-base font-semibold flex items-center gap-2"><Sparkles className="w-5 h-5 text-indigo-400" /> Proveedores Soportados</h3>
                  <div className="grid grid-cols-1 gap-4">
                    {PROVIDERS_CONFIG.map((p) => {
                      const st = providers[p.id] || { enabled: false, apiKey: '', model: p.model };
                      return (
                        <div key={p.id} className={`bg-slate-900 border rounded-2xl p-5 space-y-4 ${st.enabled ? 'border-blue-500/50' : 'border-slate-800 opacity-80'}`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <div className={`w-3 h-3 rounded-full ${st.enabled && st.apiKey ? 'bg-emerald-500' : 'bg-slate-700'}`}></div>
                              <div>
                                <h4 className="font-semibold text-sm">{p.name} {p.isNative && <span className="text-[10px] px-1 py-0.5 rounded bg-indigo-500/10 text-indigo-400">Nativo</span>}</h4>
                                <span className="text-xs text-slate-400 font-mono">{p.model}</span>
                              </div>
                            </div>
                            <input type="checkbox" checked={st.enabled} onChange={(e) => setProviders(prev => ({ ...prev, [p.id]: { ...st, enabled: e.target.checked } }))} className="w-5 h-5 accent-blue-600 cursor-pointer" />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2">
                              <input type="password" value={st.apiKey} onChange={(e) => setProviders(prev => ({ ...prev, [p.id]: { ...st, apiKey: e.target.value } }))} placeholder="API Key" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs font-mono" />
                            </div>
                            <div>
                              <input type="text" value={st.model} onChange={(e) => setProviders(prev => ({ ...prev, [p.id]: { ...st, model: e.target.value } }))} placeholder={p.model} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-mono" />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="flex justify-end">
                  <button type="submit" className="px-6 py-3 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-500 shadow-lg flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" /> Guardar Ajustes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
