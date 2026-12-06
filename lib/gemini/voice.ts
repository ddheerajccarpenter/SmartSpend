const CANDIDATE_AUDIO_MIMES = [
	"audio/webm;codecs=opus",
	"audio/webm",
	"audio/mp4",
	"audio/ogg;codecs=opus",
	"audio/ogg",
] as const;

export function pickSupportedAudioMimeType(): string | undefined {
	if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
		return undefined;
	}
	return CANDIDATE_AUDIO_MIMES.find((mime) => {
		try {
			return MediaRecorder.isTypeSupported(mime);
		} catch {
			return false;
		}
	});
}

// Encode a short browser recording as mono 16kHz PCM WAV for inline Gemini transcription.
export async function pcmWave(recording: Blob): Promise<Blob> {
	const context = new AudioContext();
	try {
		const arrayBuf = await recording.arrayBuffer();
		if (arrayBuf.byteLength === 0) {
			throw new Error("Empty recording. Speak clearly and try again.");
		}
		const audio = await context.decodeAudioData(arrayBuf);
		if (!audio.duration || audio.duration < 0.15) {
			throw new Error("Recording was too short. Hold or speak clearly and try again.");
		}
		if (audio.duration > 32) {
			throw new Error("Record up to 30 seconds.");
		}
		const maxFrames = Math.min(Math.ceil(audio.duration * 16000), 30 * 16000);
		const offline = new OfflineAudioContext(1, maxFrames, 16000);
		const source = offline.createBufferSource();
		source.buffer = audio;
		source.connect(offline.destination);
		source.start();
		const samples = (await offline.startRendering()).getChannelData(0);
		const buffer = new ArrayBuffer(44 + samples.length * 2);
		const view = new DataView(buffer);
		const tag = (offset: number, s: string) =>
			Array.from(s).forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
		tag(0, "RIFF");
		view.setUint32(4, buffer.byteLength - 8, true);
		tag(8, "WAVE");
		tag(12, "fmt ");
		view.setUint32(16, 16, true);
		view.setUint16(20, 1, true);
		view.setUint16(22, 1, true);
		view.setUint32(24, 16000, true);
		view.setUint32(28, 32000, true);
		view.setUint16(32, 2, true);
		view.setUint16(34, 16, true);
		tag(36, "data");
		view.setUint32(40, samples.length * 2, true);
		for (let i = 0; i < samples.length; i++) {
			view.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
		}
		return new Blob([buffer], { type: "audio/wav" });
	} finally {
		await context.close().catch(() => {});
	}
}

export async function prepareAudioForTranscription(
	chunks: Blob[],
	recordedMimeType: string,
): Promise<{ blob: Blob; contentType: string }> {
	const rawType =
		(recordedMimeType || chunks[0]?.type || "audio/webm").split(";")[0]?.trim() || "audio/webm";
	const rawBlob = new Blob(chunks, { type: rawType });
	if (rawBlob.size < 64) {
		throw new Error("No audio captured. Check your microphone and try again.");
	}
	try {
		const wav = await pcmWave(rawBlob);
		return { blob: wav, contentType: "audio/wav" };
	} catch (err) {
		// Re-throw duration/short-recording user errors immediately.
		if (
			err instanceof Error &&
			(err.message.includes("too short") ||
				err.message.includes("30 seconds") ||
				err.message.includes("Empty"))
		) {
			throw err;
		}
		// Fallback for mobile browsers whose AudioContext cannot decode recorded container codecs.
		if (rawBlob.size > 3_500_000) {
			throw new Error("Recording too large. Try a shorter clip.");
		}
		const fallbackType =
			rawType.startsWith("audio/") || rawType === "video/webm" ? rawType : "audio/webm";
		return { blob: rawBlob, contentType: fallbackType };
	}
}

/**
 * Conservative silence detector: requires sustained speech (>= 600ms) before arming,
 * and waits 3.5s of continuous silence before auto-stopping so brief pauses never cut off speech.
 * Never throws if AudioContext is unavailable or suspended.
 */
export function stopAfterSpeech(stream: MediaStream, finish: () => void): () => void {
	if (typeof AudioContext === "undefined") {
		return () => {};
	}
	let context: AudioContext | null = null;
	let mic: MediaStreamAudioSourceNode | null = null;
	let timer: ReturnType<typeof setInterval> | null = null;

	try {
		context = new AudioContext();
		mic = context.createMediaStreamSource(stream);
		const meter = context.createAnalyser();
		meter.fftSize = 1024;
		mic.connect(meter);
		void context.resume().catch(() => {});

		const samples = new Float32Array(meter.fftSize);
		let lastSound = 0;
		let speechFrames = 0;
		let heard = false;

		timer = setInterval(() => {
			if (context?.state === "suspended") {
				void context.resume().catch(() => {});
				return;
			}
			meter.getFloatTimeDomainData(samples);
			let power = 0;
			for (const value of samples) power += value * value;
			if (Math.sqrt(power / samples.length) > 0.015) {
				lastSound = performance.now();
				speechFrames += 1;
				if (speechFrames >= 8) heard = true;
			} else if (!heard) {
				speechFrames = Math.max(0, speechFrames - 1);
			}
			if (heard && performance.now() - lastSound >= 3500) {
				finish();
			}
		}, 80);
	} catch {
		return () => {};
	}

	return () => {
		if (timer !== null) clearInterval(timer);
		try {
			mic?.disconnect();
		} catch {
			// Ignore disconnect errors.
		}
		void context?.close().catch(() => {});
	};
}
