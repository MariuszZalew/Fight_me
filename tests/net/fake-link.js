// Test helper: two in-memory links with latency, jitter, ordered delivery and a flush on close.
export function createNetwork({ latency = 10, jitter = 0, rng = () => 0 } = {}) {
  const network = { latency, cut: false, ends: {} };

  network.createLink = ({ role, events }) => {
    const end = { events, closed: false, sent: [], lastArrival: 0 };
    network.ends[role] = end;
    const otherRole = role === 'host' ? 'guest' : 'host';

    const deliver = (callback) => {
      if (network.cut) return;
      const delay = network.latency + Math.floor(rng() * jitter);
      end.lastArrival = Math.max(end.lastArrival, Date.now() + delay);
      setTimeout(() => {
        const other = network.ends[otherRole];
        if (!other.closed) callback(other.events);
      }, end.lastArrival - Date.now());
    };

    return {
      send(message) {
        if (end.closed) return;
        const data = JSON.parse(JSON.stringify(message));
        end.sent.push(data);
        deliver((other) => other.onMessage(data));
      },
      close() {
        if (end.closed) return;
        end.closed = true;
        deliver((other) => other.onClosed());
      },
    };
  };

  network.connect = () => {
    network.ends.host.events.onConnected();
    network.ends.guest.events.onConnected();
  };
  return network;
}
