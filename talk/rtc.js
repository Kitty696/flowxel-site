// The video call itself, shared by the visitor's page and the sales desk. Sound and picture go straight between the two
// devices. The desk always makes the offer, so the two sides never talk over each other while setting up.
export function openCall({ ice, relayOnly, desk, n, tracks, send, onStream, onState }) {
  const pc = new RTCPeerConnection({ iceServers: ice, iceTransportPolicy: relayOnly ? 'relay' : 'all' });
  const remote = new MediaStream(), early = [];
  let closed = false, senders = {}, timer = 0, busy = Promise.resolve();
  const say = (d) => { if (!closed) send({ t: 'sig', n, d }); };

  pc.onicecandidate = (e) => { if (e.candidate) say({ c: e.candidate.toJSON() }); };
  pc.ontrack = (e) => { if (!remote.getTracks().includes(e.track)) remote.addTrack(e.track); onStream(remote); };
  pc.onconnectionstatechange = () => {
    if (closed) return;
    const s = pc.connectionState; clearTimeout(timer);
    onState(s);
    // Moving from wifi to mobile data breaks the route. Look for a new one rather than ending the call.
    if (s === 'failed') mend(); else if (s === 'disconnected') timer = setTimeout(mend, 3000);
  };

  async function offer(restart) {
    await pc.setLocalDescription(await pc.createOffer({ iceRestart: !!restart }));
    say({ s: pc.localDescription });
  }
  function mend() { if (closed) return; if (desk) busy = busy.then(() => (pc.signalingState === 'stable' ? offer(true) : undefined)).catch(warn); else say({ mend: 1 }); }
  const warn = (e) => console.warn('call', e);

  if (desk) {
    for (const kind of ['audio', 'video']) senders[kind] = pc.addTransceiver(tracks[kind] || kind, { direction: 'sendrecv' }).sender;
    busy = offer().catch(warn);
  }

  async function take(d) {
    // Both sides notice a broken route at about the same time. One new offer is enough, and a second would cross with the first.
    if (d.mend && desk) return pc.signalingState === 'stable' ? offer(true) : undefined;
    if (d.s) {
      if (d.s.type === 'offer' && desk) return;
      await pc.setRemoteDescription(d.s);
      if (d.s.type === 'offer') {
        for (const t of pc.getTransceivers()) {
          const kind = t.receiver.track.kind;
          if (senders[kind]) continue;
          senders[kind] = t.sender; t.direction = 'sendrecv';
          if (tracks[kind]) await t.sender.replaceTrack(tracks[kind]);
        }
        await pc.setLocalDescription(await pc.createAnswer());
        say({ s: pc.localDescription });
      }
      while (early.length) await pc.addIceCandidate(early.shift()).catch(warn);
    } else if (d.c) {
      if (pc.remoteDescription) await pc.addIceCandidate(d.c).catch(warn); else early.push(d.c);
    }
  }

  return {
    pc,
    signal(m) { if (!closed && m.n === n && m.d) busy = busy.then(() => take(m.d)).catch(warn); },
    // Turning a camera on or off swaps the picture without setting the call up again.
    async setTrack(kind, track) { tracks[kind] = track; if (senders[kind]) await senders[kind].replaceTrack(track); },
    close() { closed = true; clearTimeout(timer); pc.close(); },
  };
}

// Our own live connection to the sales desk. It checks in often, and a connection that stops answering (a phone going from
// wifi to mobile data, a laptop waking up) is given up on quickly so a new one can be made.
export function connect(path, { onOpen, onMessage, onClose }) {
  const ws = new WebSocket(location.origin.replace(/^http/, 'ws') + path);
  let beat = 0, due = 0, over = false;
  const end = () => { if (over) return false; over = true; clearInterval(beat); clearTimeout(due); window.removeEventListener('online', check); return true; };
  const dead = () => { if (end()) { ws.close(); if (onClose) onClose(); } };
  function check() { if (over || ws.readyState !== 1) return; ws.send('ping'); if (!due) due = setTimeout(dead, 6000); }
  due = setTimeout(dead, 12000);   // never opened
  ws.onopen = () => { if (over) return; clearTimeout(due); due = 0; beat = setInterval(check, 25000); if (onOpen) onOpen(); };
  ws.onmessage = (e) => { clearTimeout(due); due = 0; if (over || e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } onMessage(m); };
  ws.onclose = dead;
  window.addEventListener('online', check);
  return { check, send: (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, close: () => { end(); ws.close(); }, get live() { return !over && ws.readyState === 1; } };
}

export const clock = (secs) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
