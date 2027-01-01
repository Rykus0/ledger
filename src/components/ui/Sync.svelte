<script>
  import { onDestroy, tick } from 'svelte';
  import QRCode from 'qrcode';
  import jsQR from 'jsqr';
  import { createBackup, restoreBackup } from '../../stores/data.js';
  import { parseBackup } from '../../lib/backup.js';

  const iceServers = [{ urls: 'stun:stun.cloudflare.com:3478' }];

  let peer;
  let channel;
  let role = '';
  let phase = 'idle';
  let localSignal = '';
  let remoteSignal = '';
  let qrUrl = '';
  let status = '';
  let busy = false;
  let scanning = false;
  let video;
  let canvas;
  let stream;
  let scanFrame;
  let receivedChunks = [];

  function closeConnection() {
    cancelAnimationFrame(scanFrame);
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    scanning = false;
    channel?.close();
    peer?.close();
    channel = null;
    peer = null;
  }

  function cancelSync() {
    closeConnection();
    role = '';
    phase = 'idle';
    localSignal = '';
    remoteSignal = '';
    qrUrl = '';
    status = '';
  }

  onDestroy(closeConnection);

  async function waitForIceGathering(connection) {
    if (connection.iceGatheringState === 'complete') return;
    await new Promise((resolve) => {
      const timeout = setTimeout(resolve, 5000);
      connection.addEventListener('icegatheringstatechange', () => {
        if (connection.iceGatheringState === 'complete') {
          clearTimeout(timeout);
          resolve();
        }
      });
    });
  }

  function bindChannel(dataChannel) {
    channel = dataChannel;
    channel.binaryType = 'arraybuffer';
    channel.addEventListener('open', () => {
      status =
        role === 'sender' ? 'Connected. Sending Ledger data…' : 'Connected.';
      if (role === 'sender') sendBackup();
    });
    channel.addEventListener('message', async (event) => {
      const message = JSON.parse(event.data);
      switch (message.type) {
        case 'start':
          receivedChunks = [];
          break;
        case 'chunk':
          receivedChunks[message.index] = message.data;
          break;
        case 'complete': {
          const backupText = receivedChunks.join('');
          try {
            const backup = parseBackup(backupText);
            const count = backup.data.transactions.length;
            if (
              !confirm(
                `Replace ALL current data with the synced backup containing ${count} transactions? This cannot be undone.`
              )
            ) {
              status = 'Sync cancelled. No data was changed.';
              return;
            }
            await restoreBackup(backup);
            status = `Synced ${count} transactions.`;
            phase = 'complete';
          } catch (error) {
            status = `Sync failed: ${error.message}`;
          }
          break;
        }
      }
    });
    channel.addEventListener('error', () => {
      status = 'The device connection failed.';
    });
  }

  async function sendBackup() {
    try {
      const backupText = await createBackup();
      const chunkSize = 16_384;
      const chunks = [];
      for (let index = 0; index < backupText.length; index += chunkSize) {
        chunks.push(backupText.slice(index, index + chunkSize));
      }
      channel.send(JSON.stringify({ type: 'start', chunks: chunks.length }));
      for (const [index, data] of chunks.entries()) {
        channel.send(JSON.stringify({ type: 'chunk', index, data }));
      }
      channel.send(JSON.stringify({ type: 'complete' }));
      status = 'Ledger data sent.';
    } catch (error) {
      status = `Sync failed: ${error.message}`;
    }
  }

  async function makeQr(text) {
    try {
      qrUrl = await QRCode.toDataURL(text, {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: 320,
      });
    } catch {
      qrUrl = '';
      status =
        'The connection code is too large for a QR. Use manual entry instead.';
    }
  }

  async function beginSender() {
    closeConnection();
    role = 'sender';
    phase = 'offer';
    localSignal = '';
    remoteSignal = '';
    qrUrl = '';
    status = 'Creating connection code…';
    busy = true;
    try {
      peer = new RTCPeerConnection({ iceServers });
      bindChannel(peer.createDataChannel('ledger-sync', { ordered: true }));
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await waitForIceGathering(peer);
      localSignal = peer.localDescription.sdp;
      await makeQr(localSignal);
      status = 'Show or copy this code on the receiving device.';
    } catch (error) {
      status = `Could not create a connection: ${error.message}`;
    } finally {
      busy = false;
    }
  }

  async function beginReceiver() {
    closeConnection();
    role = 'receiver';
    phase = 'answer';
    localSignal = '';
    remoteSignal = '';
    qrUrl = '';
    status = 'Paste or scan the sender’s connection code.';
  }

  async function acceptOffer() {
    if (!remoteSignal.trim()) return;
    busy = true;
    status = 'Creating answer…';
    try {
      peer = new RTCPeerConnection({ iceServers });
      peer.addEventListener('datachannel', (event) =>
        bindChannel(event.channel)
      );
      await peer.setRemoteDescription({
        type: 'offer',
        sdp: remoteSignal.trim(),
      });
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      await waitForIceGathering(peer);
      localSignal = peer.localDescription.sdp;
      await makeQr(localSignal);
      status = 'Send this answer back to the sender.';
    } catch (error) {
      status = `Could not read the connection code: ${error.message}`;
    } finally {
      busy = false;
    }
  }

  async function acceptAnswer() {
    if (!remoteSignal.trim()) return;
    busy = true;
    status = 'Connecting…';
    try {
      await peer.setRemoteDescription({
        type: 'answer',
        sdp: remoteSignal.trim(),
      });
      phase = 'connecting';
      status = 'Waiting for the devices to connect…';
    } catch (error) {
      status = `Could not read the answer: ${error.message}`;
    } finally {
      busy = false;
    }
  }

  async function copySignal() {
    try {
      await navigator.clipboard.writeText(localSignal);
      status = 'Connection code copied.';
    } catch {
      status = 'Select the connection code and copy it manually.';
    }
  }

  async function scanQr() {
    if (scanning) {
      closeScanner();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      status = 'Camera access is not available in this browser.';
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      scanning = true;
      await tick();
      video.srcObject = stream;
      await video.play();
      scanFrame = requestAnimationFrame(scanLoop);
    } catch (error) {
      status = `Could not open the camera: ${error.message}`;
    }
  }

  function closeScanner() {
    cancelAnimationFrame(scanFrame);
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    scanning = false;
  }

  function scanLoop() {
    if (!scanning || video.readyState !== video.HAVE_ENOUGH_DATA) {
      scanFrame = requestAnimationFrame(scanLoop);
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const result = jsQR(image.data, image.width, image.height);
    if (result?.data) {
      remoteSignal = result.data;
      closeScanner();
      status = 'QR code read. Continue when ready.';
      return;
    }
    scanFrame = requestAnimationFrame(scanLoop);
  }
</script>

<section class="sync">
  <h3>Synchronize devices</h3>
  <p class="muted hint">
    Connect two devices directly over WebRTC. Both devices must remain open
    during the transfer.
  </p>

  {#if phase === 'idle'}
    <div class="sync-actions">
      <button on:click={beginSender}>Send to another device</button>
      <button on:click={beginReceiver}>Receive from another device</button>
    </div>
  {:else}
    <div class="sync-actions">
      {#if phase === 'offer'}
        <button disabled={busy} on:click={copySignal}>Copy code</button>
        <button on:click={beginSender} disabled={busy}>Restart</button>
      {:else if phase === 'answer'}
        <button disabled={busy} on:click={acceptOffer}>Create answer</button>
        <button on:click={beginReceiver} disabled={busy}>Restart</button>
      {:else if phase === 'connecting'}
        <button on:click={beginSender}>Start another sync</button>
      {/if}
      <button on:click={cancelSync}>Cancel</button>
    </div>

    {#if role === 'receiver' && !localSignal}
      <label class="sync-field">
        Sender code
        <textarea
          bind:value={remoteSignal}
          rows="6"
          spellcheck="false"
          placeholder="Paste the sender’s connection code"
        ></textarea>
      </label>
      <button on:click={scanQr}>
        {scanning ? 'Stop camera' : 'Scan sender QR'}
      </button>
    {/if}

    {#if localSignal}
      {#if qrUrl}
        <img class="sync-qr" src={qrUrl} alt="WebRTC connection QR code" />
      {/if}
      <label class="sync-field">
        {role === 'sender' ? 'Sender code' : 'Answer code'}
        <textarea bind:value={localSignal} rows="6" readonly></textarea>
      </label>
    {/if}

    {#if role === 'sender' && phase === 'offer'}
      <label class="sync-field">
        Answer code
        <textarea
          bind:value={remoteSignal}
          rows="6"
          spellcheck="false"
          placeholder="Paste or scan the receiving device’s answer"
        ></textarea>
      </label>
      <div class="sync-actions">
        <button on:click={acceptAnswer} disabled={!remoteSignal.trim() || busy}>
          Connect
        </button>
        <button on:click={scanQr}>
          {scanning ? 'Stop camera' : 'Scan answer QR'}
        </button>
      </div>
    {/if}
  {/if}

  {#if scanning}
    <video bind:this={video} autoplay muted playsinline></video>
  {/if}
  <canvas bind:this={canvas} class="sr-only"></canvas>

  {#if status}
    <p class="status" role="status">{status}</p>
  {/if}
</section>
