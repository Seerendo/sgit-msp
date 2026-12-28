import { Injectable } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxyFactory, Transport } from '@nestjs/microservices';
import type { ClientProxy } from '@nestjs/microservices';

const DEFAULT_TIMEOUT_MS = 10000;

// Sufijo de las variables de entorno de cada microservicio (MS_<name>_HOST, MS_<name>_PORT, MS_<name>_TIMEOUT_MS)
export type MicroserviceName = 'SECURITY' | 'ORGANIZATION' | 'CATALOG' | 'INVENTORY' | 'AUDIT';

/** Un ClientProxy TCP por microservicio, creado una sola vez y cerrado al apagar. */
@Injectable()
export class ClientProxyService implements OnApplicationShutdown {
    readonly #clients = new Map<MicroserviceName, ClientProxy>();

    constructor(private readonly config: ConfigService) {}

    forService(name: MicroserviceName): ClientProxy {
        let client = this.#clients.get(name);
        if (!client) {
            client = ClientProxyFactory.create({
                transport: Transport.TCP,
                options: {
                    host: this.config.getOrThrow<string>(`MS_${name}_HOST`),
                    port: parseInt(this.config.getOrThrow<string>(`MS_${name}_PORT`), 10),
                },
            });
            this.#clients.set(name, client);
        }
        return client;
    }

    timeoutFor(name: MicroserviceName): number {
        return parseInt(this.config.get<string>(`MS_${name}_TIMEOUT_MS`, String(DEFAULT_TIMEOUT_MS)), 10);
    }

    async onApplicationShutdown(): Promise<void> {
        await Promise.all(
            [...this.#clients.values()].map(async (client): Promise<void> => {
                await client.close();
            }),
        );
    }
}
