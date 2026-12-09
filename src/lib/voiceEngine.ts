declare global {
  interface Window {
    TaraVedaNative?: {
      speak: (text: string, langCode: string) => void;
      stop: () => void;
      startVoiceInput: (langCode: string) => void;
      stopVoiceInput: () => void;
    };
    TaraVedaVoice?: {
      speak: (text: string, langTag: string) => void;
      stop: () => void;
      startListening: (langTag: string) => void;
      stopListening: () => void;
    };
    onTaraVedaTtsState?: (state: 'speaking' | 'idle') => void;
    onTaraVedaSttState?: (state: 'listening' | 'idle') => void;
    onTaraVedaSpeechResult?: (transcript: string) => void;
    onTaraVedaSttResult?: (transcript: string) => void;
  }
}

export type VoiceLangInput = 'en' | 'hinglish' | 'hi' | 'en-IN' | 'hi-IN';

let activeSarvamAudio: HTMLAudioElement | null = null;

export function resolveVoiceLangTag(lang: VoiceLangInput): 'en-IN' | 'hi-IN' {
  return lang === 'hi' || lang === 'hi-IN' ? 'hi-IN' : 'en-IN';
}

export function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/\*\*/g, '')
    .replace(/[#`•✦→]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function speakLocalFallback(
  clean: string,
  langTag: 'en-IN' | 'hi-IN',
  onStateChange?: (state: 'speaking' | 'idle') => void
): void {
  if (typeof window !== 'undefined' && (window.TaraVedaNative || window.TaraVedaVoice)) {
    window.onTaraVedaTtsState = (st) => onStateChange?.(st);
    const bridge = window.TaraVedaNative ?? window.TaraVedaVoice;
    bridge?.speak(clean, langTag);
    return;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = langTag;
    utter.rate = 0.96;
    utter.onstart = () => onStateChange?.('speaking');
    utter.onend = () => onStateChange?.('idle');
    utter.onerror = () => onStateChange?.('idle');
    onStateChange?.('speaking');
    window.speechSynthesis.speak(utter);
    return;
  }

  onStateChange?.('idle');
}

/**
 * Unified Web + Native + Optional Sarvam AI (bulbul:v2) Speech Controller.
 */
export async function speakText(
  rawText: string,
  language: VoiceLangInput = 'en-IN',
  onStateChange?: (state: 'speaking' | 'idle') => void
): Promise<void> {
  const clean = stripMarkdownForSpeech(rawText);
  if (!clean) return;

  const langTag = resolveVoiceLangTag(language);
  const sarvamKey = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_SARVAM_API_KEY;

  if (sarvamKey && typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      onStateChange?.('speaking');
      const res = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': sarvamKey,
        },
        body: JSON.stringify({
          inputs: [clean.slice(0, 500)],
          target_language_code: langTag,
          speaker: langTag === 'hi-IN' ? 'meera' : 'anushka',
          model: 'bulbul:v2',
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { audios?: string[] };
        const b64 = data.audios?.[0];
        if (b64) {
          if (activeSarvamAudio) {
            activeSarvamAudio.pause();
            activeSarvamAudio = null;
          }
          const audio = new Audio(`data:audio/wav;base64,${b64}`);
          activeSarvamAudio = audio;
          audio.onended = () => {
            activeSarvamAudio = null;
            onStateChange?.('idle');
          };
          audio.onerror = () => {
            activeSarvamAudio = null;
            speakLocalFallback(clean, langTag, onStateChange);
          };
          await audio.play();
          return;
        }
      }
    } catch {
      // Fall back to on-device native TTS / Web speechSynthesis
    }
  }

  speakLocalFallback(clean, langTag, onStateChange);
}

export function speakOffline(
  rawText: string,
  langTag: 'en-IN' | 'hi-IN' = 'en-IN',
  onStateChange?: (state: 'speaking' | 'idle') => void
): void {
  const clean = stripMarkdownForSpeech(rawText);
  if (!clean) return;
  speakLocalFallback(clean, langTag, onStateChange);
}

export function stopOfflineSpeech(onStateChange?: (state: 'speaking' | 'idle') => void): void {
  if (activeSarvamAudio) {
    activeSarvamAudio.pause();
    activeSarvamAudio = null;
  }
  if (typeof window !== 'undefined') {
    window.TaraVedaNative?.stop();
    window.TaraVedaVoice?.stop();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
  onStateChange?.('idle');
}

export function startVoiceInput(
  language: VoiceLangInput,
  onTranscript: (text: string) => void,
  onStateChange?: (state: 'listening' | 'idle') => void
): () => void {
  const langTag = resolveVoiceLangTag(language);
  if (typeof window !== 'undefined' && (window.TaraVedaNative || window.TaraVedaVoice)) {
    const handleResult = (txt: string) => onTranscript(txt);
    window.onTaraVedaSpeechResult = handleResult;
    window.onTaraVedaSttResult = handleResult;
    window.onTaraVedaSttState = (st) => onStateChange?.(st);
    if (window.TaraVedaNative) {
      window.TaraVedaNative.startVoiceInput(langTag);
      return () => window.TaraVedaNative?.stopVoiceInput();
    }
    window.TaraVedaVoice?.startListening(langTag);
    return () => window.TaraVedaVoice?.stopListening();
  }

  const SpeechRec =
    (window as unknown as Record<string, unknown>).SpeechRecognition ||
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  if (typeof SpeechRec === 'function') {
    const rec = new (SpeechRec as new () => {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onend: () => void;
      onerror: () => void;
      start: () => void;
      stop: () => void;
    })();
    rec.lang = langTag;
    rec.interimResults = false;
    rec.onresult = (e) => {
      const txt = e.results?.[0]?.[0]?.transcript;
      if (txt) onTranscript(txt);
    };
    rec.onend = () => onStateChange?.('idle');
    rec.onerror = () => onStateChange?.('idle');
    onStateChange?.('listening');
    rec.start();
    return () => rec.stop();
  }

  onStateChange?.('idle');
  return () => {};
}

export const startOfflineListening = startVoiceInput;
