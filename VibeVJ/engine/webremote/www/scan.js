// The scan of the venue with a phone (scan.html): the phone films the room (or picks a video, photos, or a finished
// .ply / .splat of a scanner app) and sends it to VibeVJ, which builds a Gaussian splat scan from the pictures and puts
// it on the stage (engine/stage/stage_scan.shio). Talks to engine/webremote/webremote.shio: POST /api/pair, GET
// /api/scan, POST /api/scan/begin, /api/scan/data?id=&n= (binary), /api/scan/finish, /api/scan/cancel.
//
// A video is not sent as it is: this page plays it and takes its pictures (about 2.5 a second, at most MAX_PICTURES,
// the long side EDGE pixels of the quality, blurred ones left out), so the upload is small and VibeVJ needs no video
// decoder for the build. Two ways to film:
//   - the camera app of the phone (an <input type=file capture>): works on the plain http:// of the web remote;
//   - the camera in this page (getUserMedia): pictures are taken while filming. Browsers give a page the camera only
//     in a secure context (https://, or http://localhost), so the button for it shows only there.
// A .ply of Gaussian splats is turned into the .splat format here (32 bytes a splat instead of about 250: position,
// size, colour, turn; VibeVJ draws a splat with one colour from every side, so nothing it shows is lost).
(function () {
	'use strict';
	const $ = (id) => document.getElementById(id);
	const store = {
		get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
		set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } },
	};
	const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

	const EDGE = { fast: 1280, normal: 1600, fine: 1920 };   // the long side of a picture
	const PICTURES_A_SECOND = 2.5;
	const JPEG_QUALITY = 0.9;
	const SH_C0 = 0.28209479177387814;

	let token = store.get('vibevj-remote-token');
	let state = null;          // the last answer of /api/scan
	let limits = { min_frames: 8, max_frames: 400, max_frame_bytes: 3000000, part_bytes: 2000000, max_file_bytes: 268435456 };
	let work = null;           // what is being sent: {cancelled, job}
	let pollTimer = 0;

	// ---------------------------------------------------------------- the server

	async function api(path, body) {
		const opts = { cache: 'no-store', headers: {} };
		if (token) opts.headers['X-Remote-Token'] = token;
		if (body !== undefined) {
			opts.method = 'POST';
			opts.headers['Content-Type'] = 'application/json';
			opts.body = JSON.stringify(body);
		}
		try {
			const res = await fetch(path, opts);
			let data = null;
			try { data = await res.json(); } catch (e) { }
			return { status: res.status, data };
		} catch (e) {
			return null;
		}
	}

	// One picture or one part of a file. Tries again when the connection drops or VibeVJ says "too many"
	async function send(job, n, blob) {
		let last = 'No connection to VibeVJ.';
		for (let attempt = 0; attempt < 5; attempt++) {
			if (work && work.cancelled) throw new Error('cancelled');
			try {
				const res = await fetch('api/scan/data?id=' + encodeURIComponent(job) + '&n=' + n, {
					method: 'POST',
					cache: 'no-store',
					headers: { 'X-Remote-Token': token, 'Content-Type': 'application/octet-stream' },
					body: blob,
				});
				if (res.ok) return;
				let data = null;
				try { data = await res.json(); } catch (e) { }
				last = (data && data.error) || ('VibeVJ answers ' + res.status);
				if (res.status !== 429 && res.status < 500) break;
			} catch (e) { }
			await sleep(400 * (attempt + 1));
		}
		throw new Error(last);
	}

	function setLink(ok) { $('link').classList.toggle('ok', !!ok); }

	// ---------------------------------------------------------------- pairing

	function unpaired(msg) {
		token = null;
		store.set('vibevj-remote-token', null);
		$('sc-pair').hidden = false;
		$('sc-new').hidden = true;
		$('sc-note').hidden = true;
		$('pair-msg').textContent = msg || '';
	}

	async function pair(pin) {
		$('pair-msg').textContent = '';
		const r = await api('api/pair', { pin: String(pin).trim() });
		if (!r) { $('pair-msg').textContent = 'VibeVJ does not answer. Is the web remote on?'; return false; }
		if (r.status !== 200 || !r.data || !r.data.token) { $('pair-msg').textContent = (r.data && r.data.error) || 'Could not pair.'; return false; }
		token = r.data.token;
		store.set('vibevj-remote-token', token);
		$('sc-pair').hidden = true;
		poll();
		return true;
	}

	$('pair-form').addEventListener('submit', (e) => { e.preventDefault(); pair($('pin').value); });

	// ---------------------------------------------------------------- what VibeVJ says

	function note(text, bad) {
		const el = $('sc-note');
		el.hidden = !text;
		el.textContent = text || '';
		el.classList.toggle('bad', !!bad);
	}

	function stateText(j) {
		if (j.state === 'receiving') return 'Receiving' + (j.frames ? ' · ' + j.frames + ' pictures' : '');
		if (j.state === 'waiting') return j.status || 'Waiting';
		if (j.state === 'building') return (j.status || 'Building') + (j.total > 1 ? ' · ' + Math.round(100 * j.done / j.total) + ' %' : '');
		if (j.state === 'done') return 'On the stage';
		if (j.state === 'stopped') return 'Stopped';
		return 'Failed';
	}

	function renderJobs(jobs) {
		$('sc-jobs-title').hidden = !jobs.length;
		const box = $('sc-jobs');
		const cards = jobs.map((j) => {
			const el = document.createElement('section');
			el.className = 'sc-card sc-job ' + j.state;
			el.dataset.id = j.id;
			const head = document.createElement('div');
			head.className = 'sc-job-head';
			const name = document.createElement('b');
			name.textContent = j.name;
			const st = document.createElement('span');
			st.className = 'sc-state';
			st.textContent = stateText(j);
			head.append(name, st);
			el.append(head);
			if (j.state === 'building' || j.state === 'receiving') {
				const bar = document.createElement('div');
				bar.className = 'sc-progress' + (j.total > 1 ? '' : ' busy');
				const fill = document.createElement('i');
				if (j.total > 1) fill.style.width = Math.round(100 * j.done / j.total) + '%';
				bar.append(fill);
				el.append(bar);
			}
			if (j.error) {
				const err = document.createElement('div');
				err.className = 'sc-err';
				err.textContent = j.error;
				el.append(err);
			}
			if (j.warning) {
				const warn = document.createElement('div');
				warn.className = 'sc-warn';
				warn.textContent = j.warning;
				el.append(warn);
			}
			if (j.mine && (j.state === 'building' || j.state === 'waiting')) {
				const stop = document.createElement('button');
				stop.className = 'btn';
				stop.textContent = 'Stop';
				stop.addEventListener('click', async () => { stop.disabled = true; await api('api/scan/cancel', { id: j.id }); poll(); });
				el.append(stop);
			}
			return el;
		});
		box.replaceChildren(...cards);
	}

	async function poll() {
		clearTimeout(pollTimer);
		if (!token) { unpaired(''); return; }
		const r = await api('api/scan');
		let next = 3000;
		if (!r) {
			setLink(false);
			note('No connection to VibeVJ. Is the web remote on, and the phone in the same network?', true);
		} else if (r.status === 401) {
			setLink(false);
			unpaired('');
			return;
		} else if (r.status === 501) {
			setLink(true);
			note('This VibeVJ takes no scans (an older version).', true);
		} else if (r.status === 200 && r.data) {
			setLink(true);
			state = r.data;
			if (state.limits) limits = state.limits;
			const t = state.tools || {};
			let text = '';
			let bad = false;
			if (!state.allowed) { text = 'Scans from phones are off. In VibeVJ: Stage › Add › Scan with a phone, switch on "Phones can send scans".'; bad = true; }
			else if (state.show) { text = 'VibeVJ is in show mode: no scans now.'; bad = true; }
			else if (t.state === 'installing') text = 'VibeVJ installs the scan tools: ' + (t.status || '') + (t.progress ? ' (' + t.progress + ')' : '');
			else if (t.state === 'error') { text = 'The scan tools could not be installed in VibeVJ: ' + (t.error || ''); bad = true; }
			else if (t.state !== 'ready') text = 'The scan tools are not installed in VibeVJ yet (' + (t.download || '') + '). You can film now; the scan is built once "Install" was clicked in Stage › Add › Scan with a phone. A finished scan (.ply, .splat) needs no tools.';
			note(text, bad);
			$('sc-new').hidden = !!work || !state.allowed || !!state.show;
			// (an empty list of VibeVJ arrives as {})
			const jobs = Array.isArray(state.jobs) ? state.jobs : [];
			renderJobs(jobs);
			if (jobs.some((j) => j.state === 'building' || j.state === 'receiving' || j.state === 'waiting') || t.state === 'installing') next = 1000;
		}
		pollTimer = setTimeout(poll, next);
	}

	// ---------------------------------------------------------------- the progress of what this phone does

	// Why the last scan of this phone did not go: stays until the next one starts (the note above follows VibeVJ)
	function problem(text) {
		$('sc-error').hidden = !text;
		$('sc-error').textContent = text || '';
	}

	function showWork(title) {
		problem('');
		$('sc-new').hidden = true;
		$('sc-work').hidden = false;
		$('sc-work-title').textContent = title;
		$('sc-work-cancel').disabled = false;
		$('sc-work-cancel').textContent = 'Cancel';
		progress(0, '');
	}
	function progress(part, text) {
		$('sc-work-bar').style.width = Math.round(100 * Math.max(0, Math.min(1, part))) + '%';
		$('sc-work-text').textContent = text || '';
	}
	function thumb(source, w, h) {
		const c = $('sc-thumb');
		const ctx = c.getContext('2d');
		const k = Math.min(c.width / w, c.height / h);
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, c.width, c.height);
		ctx.drawImage(source, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k);
	}
	function endWork(error) {
		$('sc-work').hidden = true;
		if (error && error !== 'cancelled') problem(error);
		work = null;
		poll();
	}
	$('sc-work-cancel').addEventListener('click', () => {
		if (!work) return;
		// (filming in this page: the button ends the film, the pictures taken so far are the scan)
		if (work.live && !work.cancelled && !work.stopLive) { work.stopLive = true; return; }
		work.cancelled = true;
		$('sc-work-cancel').disabled = true;
	});

	async function begin(kind, order, ext) {
		const r = await api('api/scan/begin', { name: $('sc-name').value, kind, order: order || 'sequence', quality: $('sc-quality').value, ext: ext || '' });
		if (!r) throw new Error('No connection to VibeVJ.');
		if (r.status !== 200 || !r.data || !r.data.job) throw new Error((r.data && r.data.error) || ('VibeVJ answers ' + r.status));
		return r.data.job.id;
	}
	async function finish(job) {
		const r = await api('api/scan/finish', { id: job });
		if (!r) throw new Error('No connection to VibeVJ.');
		if (r.status !== 200) throw new Error((r.data && r.data.error) || ('VibeVJ answers ' + r.status));
	}

	// ---------------------------------------------------------------- pictures

	// How sharp a picture is: the variance of its Laplacian on a small grey copy (a blurred picture has little)
	const sharpCanvas = document.createElement('canvas');
	sharpCanvas.width = 128;
	sharpCanvas.height = 96;
	function sharpness(source) {
		const ctx = sharpCanvas.getContext('2d', { willReadFrequently: true });
		ctx.drawImage(source, 0, 0, 128, 96);
		const d = ctx.getImageData(0, 0, 128, 96).data;
		const g = new Float32Array(128 * 96);
		for (let i = 0; i < g.length; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
		let sum = 0, sum2 = 0, n = 0;
		for (let y = 1; y < 95; y++) {
			for (let x = 1; x < 127; x++) {
				const i = y * 128 + x;
				const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - 128] - g[i + 128];
				sum += l; sum2 += l * l; n++;
			}
		}
		const mean = sum / n;
		return sum2 / n - mean * mean;
	}

	// Leaves out a picture much less sharp than the ones before it (the phone was moved fast)
	function sharpFilter() {
		const last = [];
		return (value) => {
			const sorted = last.slice().sort((a, b) => a - b);
			const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
			last.push(value);
			if (last.length > 7) last.shift();
			return !(sorted.length >= 3 && value < 0.4 * median);
		};
	}

	const shot = document.createElement('canvas');
	// source (a video, an image, a bitmap) of w x h as a JPEG with its long side at most edge
	function toJpeg(source, w, h, edge) {
		const k = Math.min(1, edge / Math.max(w, h));
		shot.width = Math.max(2, Math.round(w * k / 2) * 2);
		shot.height = Math.max(2, Math.round(h * k / 2) * 2);
		shot.getContext('2d').drawImage(source, 0, 0, shot.width, shot.height);
		return new Promise((resolve, reject) => shot.toBlob((b) => (b ? resolve(b) : reject(new Error('This browser cannot make a JPEG.'))), 'image/jpeg', JPEG_QUALITY));
	}

	function once(el, name, ms) {
		return new Promise((resolve, reject) => {
			const timer = setTimeout(() => { cleanup(); reject(new Error('timeout')); }, ms);
			const ok = () => { cleanup(); resolve(); };
			const bad = () => { cleanup(); reject(new Error('error')); };
			function cleanup() { clearTimeout(timer); el.removeEventListener(name, ok); el.removeEventListener('error', bad); }
			el.addEventListener(name, ok, { once: true });
			el.addEventListener('error', bad, { once: true });
		});
	}

	// The pictures of a video file, sent as they are taken. Returns how many were sent
	async function sendVideo(file, job, edge) {
		const v = document.createElement('video');
		v.muted = true;
		v.playsInline = true;
		v.setAttribute('playsinline', '');
		v.preload = 'auto';
		const url = URL.createObjectURL(file);
		try {
			v.src = url;
			try { await once(v, 'loadedmetadata', 20000); } catch (e) { throw new Error('This browser cannot play the video (' + (file.type || 'unknown type') + '). Film with the camera app in the usual format, or send photos.'); }
			// (iOS shows no picture of a video that never played)
			try { await v.play(); v.pause(); } catch (e) { }
			let duration = v.duration;
			if (!isFinite(duration) || duration <= 0) {
				// a recording without a length in its header: its end is found by seeking far
				v.currentTime = 1e7;
				try { await once(v, 'seeked', 15000); } catch (e) { }
				duration = v.currentTime;
			}
			if (!(duration > 0.5)) throw new Error('The video is too short.');
			const count = Math.max(limits.min_frames, Math.min(limits.max_frames, Math.round(duration * PICTURES_A_SECOND)));
			const keep = sharpFilter();
			let sent = 0;
			for (let i = 0; i < count; i++) {
				if (work.cancelled) throw new Error('cancelled');
				v.currentTime = Math.min(duration - 0.05, (i + 0.5) * duration / count);
				try { await once(v, 'seeked', 15000); } catch (e) { continue; }
				if (!v.videoWidth) continue;
				const sharp = sharpness(v);
				// (the first pictures and the last ones are always taken: too few pictures is worse than a soft one)
				if (!keep(sharp) && count - i + sent > limits.min_frames) continue;
				const blob = await toJpeg(v, v.videoWidth, v.videoHeight, edge);
				thumb(v, v.videoWidth, v.videoHeight);
				await send(job, sent, blob);
				sent++;
				progress((i + 1) / count, 'Picture ' + sent + ' of the video sent (' + Math.round(100 * (i + 1) / count) + ' %)');
			}
			return sent;
		} finally {
			v.removeAttribute('src');
			v.load();
			URL.revokeObjectURL(url);
		}
	}

	async function loadImage(file) {
		if (window.createImageBitmap) {
			try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { }
			try { return await createImageBitmap(file); } catch (e) { }
		}
		const img = new Image();
		const url = URL.createObjectURL(file);
		try {
			img.src = url;
			await once(img, 'load', 20000);
			return img;
		} finally {
			setTimeout(() => URL.revokeObjectURL(url), 1000);
		}
	}

	async function sendPhotos(files, job, edge) {
		let sent = 0;
		for (let i = 0; i < files.length && sent < limits.max_frames; i++) {
			if (work.cancelled) throw new Error('cancelled');
			let img = null;
			try { img = await loadImage(files[i]); } catch (e) { continue; }
			const w = img.width || img.naturalWidth;
			const h = img.height || img.naturalHeight;
			if (!w || !h) continue;
			const blob = await toJpeg(img, w, h, edge);
			thumb(img, w, h);
			if (img.close) img.close();
			await send(job, sent, blob);
			sent++;
			progress((i + 1) / files.length, 'Photo ' + sent + ' of ' + files.length + ' sent');
		}
		return sent;
	}

	// A video file or photos as a scan
	async function scanMedia(files) {
		if (work || !files.length) return;
		const videos = files.filter((f) => (f.type || '').startsWith('video/') || /\.(mp4|mov|m4v|webm|3gp)$/i.test(f.name));
		const photos = files.filter((f) => !videos.includes(f));
		const edge = EDGE[$('sc-quality').value] || 1600;
		work = { cancelled: false, job: '' };
		showWork(videos.length ? 'Taking the pictures from the video' : 'Sending the photos');
		try {
			if (!videos.length && photos.length < limits.min_frames) throw new Error('A scan needs at least ' + limits.min_frames + ' photos, better 40 and more. Or film the room.');
			work.job = await begin('frames', videos.length ? 'sequence' : 'unordered');
			let sent = 0;
			if (videos.length) sent = await sendVideo(videos[0], work.job, edge);
			else sent = await sendPhotos(photos, work.job, edge);
			if (sent < limits.min_frames) throw new Error('Only ' + sent + ' pictures could be taken: too few for a scan.');
			progress(1, 'All ' + sent + ' pictures are in VibeVJ.');
			await finish(work.job);
			endWork('');
		} catch (e) {
			if (work.job) await api('api/scan/cancel', { id: work.job });
			endWork(e.message);
		}
	}

	// Filming in this page (a secure context only): pictures are taken from the camera while it runs
	async function scanLive() {
		if (work) return;
		const edge = EDGE[$('sc-quality').value] || 1600;
		work = { cancelled: false, job: '', live: true, stopLive: false };
		showWork('Filming');
		$('sc-work-cancel').textContent = 'Done';
		let stream = null;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
			const v = document.createElement('video');
			v.muted = true;
			v.playsInline = true;
			v.setAttribute('playsinline', '');
			v.srcObject = stream;
			await v.play();
			work.job = await begin('frames', 'sequence');
			const keep = sharpFilter();
			let sent = 0;
			let next = performance.now();
			while (!work.stopLive && !work.cancelled && sent < limits.max_frames) {
				const wait = next - performance.now();
				if (wait > 0) await sleep(wait);
				next = Math.max(next + 1000 / PICTURES_A_SECOND, performance.now());
				if (!v.videoWidth) continue;
				thumb(v, v.videoWidth, v.videoHeight);
				if (!keep(sharpness(v))) { progress(sent / limits.max_frames, sent + ' pictures · slower: that one was blurred'); continue; }
				const blob = await toJpeg(v, v.videoWidth, v.videoHeight, edge);
				await send(work.job, sent, blob);
				sent++;
				progress(sent / limits.max_frames, sent + ' pictures · walk slowly around the room, then tap Done');
			}
			stream.getTracks().forEach((t) => t.stop());
			stream = null;
			if (work.cancelled) throw new Error('cancelled');
			if (sent < limits.min_frames) throw new Error('Only ' + sent + ' pictures were taken: too few for a scan. Film for a minute or two.');
			$('sc-work-cancel').disabled = true;
			progress(1, 'All ' + sent + ' pictures are in VibeVJ.');
			await finish(work.job);
			endWork('');
		} catch (e) {
			if (stream) stream.getTracks().forEach((t) => t.stop());
			if (work.job) await api('api/scan/cancel', { id: work.job });
			const denied = e && (e.name === 'NotAllowedError' || e.name === 'NotFoundError');
			endWork(denied ? 'The browser gave this page no camera. Allow the camera for this page, or use "Film with the camera app".' : e.message);
		}
	}

	// ---------------------------------------------------------------- a finished scan

	const PLY_TYPES = {
		char: [1, 'getInt8'], int8: [1, 'getInt8'], uchar: [1, 'getUint8'], uint8: [1, 'getUint8'],
		short: [2, 'getInt16'], int16: [2, 'getInt16'], ushort: [2, 'getUint16'], uint16: [2, 'getUint16'],
		int: [4, 'getInt32'], int32: [4, 'getInt32'], uint: [4, 'getUint32'], uint32: [4, 'getUint32'],
		float: [4, 'getFloat32'], float32: [4, 'getFloat32'], double: [8, 'getFloat64'], float64: [8, 'getFloat64'],
	};

	// The header of a .ply: {format, count, stride, props: {name: {offset, get}}, start (the byte its data begins at),
	// vertexFirst} or null when it is none
	function plyHeader(bytes) {
		const text = new TextDecoder('latin1').decode(bytes);
		const end = text.indexOf('end_header');
		if (!text.startsWith('ply') || end < 0) return null;
		const nl = text.indexOf('\n', end);
		if (nl < 0) return null;
		const h = { format: '', count: 0, stride: 0, props: {}, start: nl + 1, vertexFirst: true, list: false };
		let inVertex = false, seen = false;
		for (const raw of text.slice(0, end).split('\n')) {
			const p = raw.trim().split(/\s+/);
			if (p[0] === 'format') h.format = p[1];
			else if (p[0] === 'element') {
				inVertex = p[1] === 'vertex';
				if (inVertex) { h.count = parseInt(p[2], 10) || 0; seen = true; }
				else if (!seen && parseInt(p[2], 10) > 0) h.vertexFirst = false;
			} else if (p[0] === 'property' && inVertex) {
				if (p[1] === 'list') { h.list = true; continue; }
				const t = PLY_TYPES[p[1]];
				if (!t) return null;
				h.props[p[2]] = { offset: h.stride, get: t[1] };
				h.stride += t[0];
			}
		}
		return seen ? h : null;
	}

	// A .ply of Gaussian splats as .splat parts (32 bytes a splat), sent as they are made. Returns the parts sent
	async function sendPlyAsSplat(file, h, job) {
		const P = h.props;
		const at = (name) => P[name];
		const perPart = Math.floor(limits.part_bytes / 32);
		const rd = (view, base, p) => (p ? view[p.get](base + p.offset, true) : 0);
		const dc = [at('f_dc_0'), at('f_dc_1'), at('f_dc_2')];
		const rgb = [at('red'), at('green'), at('blue')];
		const rot = [at('rot_0'), at('rot_1'), at('rot_2'), at('rot_3')];
		const hasRot = rot.every(Boolean);
		const byte = (v) => Math.max(0, Math.min(255, Math.round(v)));
		let part = 0;
		for (let first = 0; first < h.count; first += perPart) {
			if (work.cancelled) throw new Error('cancelled');
			const n = Math.min(perPart, h.count - first);
			const buf = await file.slice(h.start + first * h.stride, h.start + (first + n) * h.stride).arrayBuffer();
			if (buf.byteLength < n * h.stride) throw new Error('The .ply file ends before its last splat.');
			const view = new DataView(buf);
			const out = new ArrayBuffer(n * 32);
			const o = new DataView(out);
			const ob = new Uint8Array(out);
			for (let i = 0; i < n; i++) {
				const b = i * h.stride;
				const w = i * 32;
				o.setFloat32(w, rd(view, b, P.x), true);
				o.setFloat32(w + 4, rd(view, b, P.y), true);
				o.setFloat32(w + 8, rd(view, b, P.z), true);
				o.setFloat32(w + 12, Math.exp(rd(view, b, P.scale_0)), true);
				o.setFloat32(w + 16, Math.exp(rd(view, b, P.scale_1)), true);
				o.setFloat32(w + 20, Math.exp(rd(view, b, P.scale_2)), true);
				if (dc[0] && dc[1] && dc[2]) {
					for (let c = 0; c < 3; c++) ob[w + 24 + c] = byte((0.5 + SH_C0 * rd(view, b, dc[c])) * 255);
				} else if (rgb[0] && rgb[1] && rgb[2]) {
					const div = rgb[0].get.startsWith('getFloat') ? 1 / 255 : 1;
					for (let c = 0; c < 3; c++) ob[w + 24 + c] = byte(rd(view, b, rgb[c]) / div);
				} else {
					ob[w + 24] = ob[w + 25] = ob[w + 26] = 255;
				}
				ob[w + 27] = P.opacity ? byte(255 / (1 + Math.exp(-rd(view, b, P.opacity)))) : 255;
				let q0 = 1, q1 = 0, q2 = 0, q3 = 0;
				if (hasRot) {
					q0 = rd(view, b, rot[0]); q1 = rd(view, b, rot[1]); q2 = rd(view, b, rot[2]); q3 = rd(view, b, rot[3]);
					const l = Math.hypot(q0, q1, q2, q3);
					if (l > 0) { q0 /= l; q1 /= l; q2 /= l; q3 /= l; } else { q0 = 1; q1 = q2 = q3 = 0; }
				}
				ob[w + 28] = byte(q0 * 128 + 128);
				ob[w + 29] = byte(q1 * 128 + 128);
				ob[w + 30] = byte(q2 * 128 + 128);
				ob[w + 31] = byte(q3 * 128 + 128);
			}
			await send(job, part, new Blob([out]));
			part++;
			progress((first + n) / h.count, Math.round((first + n) / 1000) + ' of ' + Math.round(h.count / 1000) + ' thousand splats sent');
		}
		return part;
	}

	async function sendRaw(file, job) {
		let part = 0;
		for (let pos = 0; pos < file.size; pos += limits.part_bytes) {
			if (work.cancelled) throw new Error('cancelled');
			await send(job, part, file.slice(pos, Math.min(file.size, pos + limits.part_bytes)));
			part++;
			progress(Math.min(1, (pos + limits.part_bytes) / file.size), Math.round(Math.min(file.size, pos + limits.part_bytes) / 1048576) + ' of ' + Math.round(file.size / 1048576) + ' MB sent');
		}
		return part;
	}

	async function scanFile(file) {
		if (work || !file) return;
		work = { cancelled: false, job: '' };
		showWork('Sending ' + file.name);
		$('sc-thumb').hidden = true;
		try {
			const name = file.name.toLowerCase();
			if (!$('sc-name').value.trim()) $('sc-name').value = file.name.replace(/\.[^.]+$/, '');
			if (name.endsWith('.splat')) {
				if (file.size === 0 || file.size % 32 !== 0) throw new Error('This is no .splat file (32 bytes a splat).');
				if (file.size > limits.max_file_bytes) throw new Error('The file is too big (' + Math.round(limits.max_file_bytes / 1048576) + ' MB at most).');
				work.job = await begin('file', '', 'splat');
				await sendRaw(file, work.job);
			} else if (name.endsWith('.ply')) {
				const h = plyHeader(new Uint8Array(await file.slice(0, Math.min(file.size, 65536)).arrayBuffer()));
				if (!h) throw new Error('This is no PLY file VibeVJ reads.');
				const splats = h.props.scale_0 && h.props.scale_1 && h.props.scale_2 && h.props.x && h.props.y && h.props.z;
				if (splats && h.format === 'binary_little_endian' && h.vertexFirst && !h.list) {
					if (h.count * 32 > limits.max_file_bytes) throw new Error('The scan has too many splats (' + Math.round(limits.max_file_bytes / 32000000) + ' million at most).');
					work.job = await begin('file', '', 'splat');
					await sendPlyAsSplat(file, h, work.job);
				} else {
					// a cloud of points, or a .ply in text: as it is
					if (file.size > limits.max_file_bytes) throw new Error('The file is too big (' + Math.round(limits.max_file_bytes / 1048576) + ' MB at most).');
					work.job = await begin('file', '', 'ply');
					await sendRaw(file, work.job);
				}
			} else {
				throw new Error('A finished scan is a .ply or a .splat file (the export of a scanner app: Scaniverse, Polycam, Luma, ...).');
			}
			progress(1, 'The scan is in VibeVJ.');
			await finish(work.job);
			endWork('');
		} catch (e) {
			if (work.job) await api('api/scan/cancel', { id: work.job });
			endWork(e.message);
		} finally {
			$('sc-thumb').hidden = false;
		}
	}

	// ---------------------------------------------------------------- buttons

	// The camera in this page where the browser gives it (a secure context), else the camera app of the phone
	const canLive = !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
	if (canLive) {
		$('sc-film').textContent = 'Film the room here';
		const app = document.createElement('button');
		app.id = 'sc-film-app';
		app.className = 'btn big';
		app.textContent = 'Film with the camera app';
		app.addEventListener('click', () => $('in-film').click());
		$('sc-film').after(app);
	}
	$('sc-film').addEventListener('click', () => (canLive ? scanLive() : $('in-film').click()));
	$('sc-pick').addEventListener('click', () => $('in-pick').click());
	$('sc-file').addEventListener('click', () => $('in-file').click());
	for (const id of ['in-film', 'in-pick']) {
		$(id).addEventListener('change', (e) => {
			const files = Array.from(e.target.files || []);
			e.target.value = '';
			// (photos in the order they were taken: their names count up)
			files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
			scanMedia(files);
		});
	}
	$('in-file').addEventListener('change', (e) => {
		const file = (e.target.files || [])[0];
		e.target.value = '';
		scanFile(file);
	});
	window.addEventListener('beforeunload', (e) => {
		if (work) { e.preventDefault(); e.returnValue = ''; }
	});

	// The PIN from the QR code of VibeVJ (#pin=123456): pairs by itself
	(async function start() {
		const m = /pin=(\d{6})/.exec(location.hash || '');
		if (m) {
			history.replaceState(null, '', location.pathname);
			if (!token) { await pair(m[1]); }
		}
		poll();
	})();
})();
