// Encode a short browser recording as mono PCM WAV for inline Gemini transcription.
export async function pcmWave(recording: Blob) {
	const context = new AudioContext();
	try {
		const audio = await context.decodeAudioData(await recording.arrayBuffer());
		if (!audio.duration || audio.duration > 32) throw new Error("Record up to 30 seconds.");
		const offline = new OfflineAudioContext(1, Math.ceil(audio.duration * 16000), 16000);
		const source = offline.createBufferSource();
		source.buffer = audio;
		source.connect(offline.destination);
		source.start();
		const samples = (await offline.startRendering()).getChannelData(0);
		const buffer = new ArrayBuffer(44 + samples.length * 2),
			view = new DataView(buffer);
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
		samples.forEach((sample, i) =>
			view.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, sample)) * 32767, true),
		);
		return new Blob([buffer], { type: "audio/wav" });
	} finally {
		await context.close();
	}
}

// Measure volume only. Gemini performs all speech recognition on the server.
export function stopAfterSpeech(stream: MediaStream, finish: () => void) {
	const context = new AudioContext();
	const mic = context.createMediaStreamSource(stream);
	const meter = context.createAnalyser();
	meter.fftSize = 1024;
	mic.connect(meter);
	void context.resume().catch(() => {});
	const samples = new Float32Array(meter.fftSize);
	let lastSound = 0,
		consecutive = 0,
		heard = false;
	const timer = setInterval(() => {
		meter.getFloatTimeDomainData(samples);
		let power = 0;
		for (const value of samples) power += value * value;
		if (Math.sqrt(power / samples.length) > 0.012) {
			lastSound = performance.now();
			if (++consecutive >= 2) heard = true;
		} else consecutive = 0;
		if (heard && performance.now() - lastSound >= 1500) finish();
	}, 80);
	return () => {
		clearInterval(timer);
		mic.disconnect();
		void context.close().catch(() => {});
	};
}
