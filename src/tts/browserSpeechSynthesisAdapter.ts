export interface TextToSpeechAdapter {
  speak(text: string): Promise<{ audioUrl?: string; durationMs?: number }>;
  stop(): void;
  isSpeaking(): boolean;
}

export class BrowserSpeechSynthesisAdapter implements TextToSpeechAdapter {
  private finish?: () => void;

  async speak(text: string) {
    if (!("speechSynthesis" in window) || !text.trim()) {
      return { durationMs: Math.max(1200, text.length * 90) };
    }

    this.stop();

    const durationMs = Math.max(1600, Math.min(12000, text.length * 110));
    await new Promise<void>((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "zh-CN";
      const voices = window.speechSynthesis.getVoices().filter(v => /^zh|^cmn/i.test(v.lang));
      utterance.voice = voices.find(v => /xiaoxiao|晓晓|ting.?ting|婷婷/i.test(v.name))
        ?? voices.find(v => /^zh[-_]CN/i.test(v.lang) && /natural|premium|enhanced|自然/i.test(v.name))
        ?? voices.find(v => /^zh[-_]CN/i.test(v.lang)) ?? voices[0] ?? null;
      utterance.rate = 0.95;
      utterance.pitch = 1.02;
      utterance.volume = 0.9;
      const finish = () => {
        clearTimeout(timer);
        if (this.finish === finish) this.finish = undefined;
        resolve();
      };
      const timer = window.setTimeout(() => this.stop(), Math.max(8000, text.length * 450));
      this.finish = finish;
      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    });
    return { durationMs };
  }

  stop() {
    if (this.finish && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    this.finish?.();
  }

  isSpeaking() {
    return Boolean(this.finish);
  }
}
