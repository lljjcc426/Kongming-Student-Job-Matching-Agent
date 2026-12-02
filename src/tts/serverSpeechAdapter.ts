import { BrowserSpeechSynthesisAdapter, type TextToSpeechAdapter } from "./browserSpeechSynthesisAdapter";

export class ServerSpeechAdapter implements TextToSpeechAdapter {
  private current?: AbortController;
  private browser = new BrowserSpeechSynthesisAdapter();

  async speak(input: string) {
    this.stop();
    const text = input.replace(/```[\s\S]*?(?:```|$)/g, " ").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*_`#>]/g, "").replace(/\s*\n+\s*/g, "，").trim();
    if (!text) return {};
    const turn = new AbortController();
    this.current = turn;
    let url: string | undefined;
    try {
      const result = await fetch("/api/tts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }), signal: AbortSignal.any([turn.signal, AbortSignal.timeout(9000)]),
      });
      if (!result.ok) throw new Error("tts unavailable");
      const blob = await result.blob();
      if (turn.signal.aborted) return {};
      url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      await new Promise<void>((resolve, reject) => {
        turn.signal.addEventListener("abort", () => { audio.pause(); resolve(); }, { once: true });
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error("audio playback failed"));
        audio.play().catch(reject);
      });
    } catch {
      if (!turn.signal.aborted) await this.browser.speak(text);
    } finally {
      if (url) URL.revokeObjectURL(url);
      if (this.current === turn) this.current = undefined;
    }
    return {};
  }

  stop() {
    this.current?.abort();
    this.current = undefined;
    this.browser.stop();
  }

  isSpeaking() { return Boolean(this.current); }
}
