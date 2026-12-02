export async function synthesizeSpeech(request, response) {
  const text = request.body?.text;
  const fail = (status, code) => response.status(status).json({ ok: false, code, fallback: "browser" });
  if (typeof text !== "string" || !text.trim() || text.length > 2000) return fail(400, "invalid_text");
  const { TTS_BASE_URL: base, TTS_MODEL: model, TTS_API_KEY: key, TTS_VOICE: voice } = process.env;
  if (!base || !model || !voice) return fail(503, "tts_unconfigured");
  const cancel = new AbortController();
  response.once("close", () => cancel.abort());
  const signal = AbortSignal.any([cancel.signal, AbortSignal.timeout(8000)]);
  try {
    const result = await fetch(base.replace(/\/+$/, "") + "/audio/speech", {
      method: "POST", redirect: "error", signal,
      headers: { "Content-Type": "application/json", ...(key && { Authorization: "Bearer " + key }) },
      body: JSON.stringify({ model, voice, input: text.trim(), response_format: "mp3" }),
    });
    if (!result.ok || !/^(audio\/mpeg|audio\/mp3|application\/octet-stream)\b/i.test(result.headers.get("content-type") || "")) {
      await result.body?.cancel();
      return fail(502, "tts_upstream_failed");
    }
    const audio = Buffer.from(await result.arrayBuffer());
    if (!audio.length) return fail(502, "tts_empty_audio");
    response.type("audio/mpeg").send(audio);
  } catch {
    if (!cancel.signal.aborted) return fail(signal.aborted ? 504 : 502, signal.aborted ? "tts_timeout" : "tts_upstream_failed");
  }
}
