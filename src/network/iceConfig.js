// PeerJS 1.5.4 still points at TURN servers retired by their operator in 2023.
// Open Relay publishes these demo credentials. Supply your own ICE servers for production.
export const ICE_SERVERS = [
  {urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']},
  {urls:['turn:openrelay.metered.ca:443?transport=tcp','turn:openrelay.metered.ca:80?transport=tcp','turns:openrelay.metered.ca:443?transport=tcp'],username:'openrelayproject',credential:'openrelayproject'},
];
export function rtcConfig(forceRelay=false){return {iceServers:ICE_SERVERS,iceTransportPolicy:forceRelay?'relay':'all'};}
