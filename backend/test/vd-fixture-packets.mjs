// Explicit wire envelopes for fixtures exercising production VD handlers.
export const vdJoin=sock=>({v:2,...(sock.vdStream?{stream:sock.vdStream}:{})});
export const vdPacket=(sock,body)=>({v:2,epoch:sock.phong.vdId,stream:sock.vdStream,...body});
