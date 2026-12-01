// A one-way connection where every message takes `delay` ticks to arrive.
export function createLink(delay) {
  const inFlight = [];
  return {
    send(now, message) {
      inFlight.push({ at: now + delay, message: structuredClone(message) });
    },
    // When each message still travelling was sent and will arrive.
    travelling() {
      return inFlight.map(({ at }) => ({ sentAt: at - delay, at }));
    },
    receive(now) {
      const arrived = [];
      while (inFlight.length > 0 && inFlight[0].at <= now) arrived.push(inFlight.shift().message);
      return arrived;
    },
  };
}
