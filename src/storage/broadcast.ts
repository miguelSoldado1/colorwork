const channels = new Map<string, BroadcastChannel | null>();

export function getBroadcastChannel(name: string) {
  let channel = channels.get(name);
  if (channel === undefined) {
    channel = openChannel(name);
    channels.set(name, channel);
  }
  return channel;
}

export function broadcast(name: string, message: unknown) {
  try {
    getBroadcastChannel(name)?.postMessage(message);
  } catch {
    // Telling other tabs is best effort.
  }
}

function openChannel(name: string) {
  try {
    return new BroadcastChannel(name);
  } catch {
    // Some restricted browser contexts expose BroadcastChannel but do not allow it to open.
    return null;
  }
}
