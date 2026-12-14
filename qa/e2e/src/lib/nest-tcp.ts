import { randomUUID } from 'node:crypto';
import { Socket } from 'node:net';

/**
 * Cliente mínimo del transporte TCP de NestJS (mensajes `<largo>#<json>`), sin dependencias.
 * Solo se usa para el arranque: crear el administrador de QA directamente en ms-security.
 */
export function sendTcp<T = any>(host: string, port: number, pattern: string, data: unknown, timeoutMs = 15000): Promise<T> {
    return new Promise((resolve, reject) => {
        const id = randomUUID();
        const socket = new Socket();
        let buffer = '';
        const timer = setTimeout(() => {
            socket.destroy();
            reject(new Error(`Timeout TCP ${pattern}`));
        }, timeoutMs);
        socket.setEncoding('utf8');
        socket.connect(port, host, () => {
            const msg = JSON.stringify({ pattern, data, id });
            socket.write(`${msg.length}#${msg}`);
        });
        socket.on('data', (chunk: string) => {
            buffer += chunk;
            for (;;) {
                const sep = buffer.indexOf('#');
                if (sep < 0) return;
                const len = Number(buffer.slice(0, sep));
                if (buffer.length < sep + 1 + len) return;
                const packet = JSON.parse(buffer.slice(sep + 1, sep + 1 + len));
                buffer = buffer.slice(sep + 1 + len);
                if (packet.id !== id) continue;
                if (packet.err) {
                    clearTimeout(timer);
                    socket.destroy();
                    reject(Object.assign(new Error(`RPC ${pattern}: ${JSON.stringify(packet.err)}`), { rpc: packet.err }));
                    return;
                }
                if (packet.isDisposed || packet.response !== undefined) {
                    clearTimeout(timer);
                    socket.destroy();
                    resolve(packet.response as T);
                    return;
                }
            }
        });
        socket.on('error', (e) => {
            clearTimeout(timer);
            reject(e);
        });
    });
}
