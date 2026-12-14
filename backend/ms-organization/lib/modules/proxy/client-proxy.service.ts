import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxy, ClientProxyFactory, Transport } from '@nestjs/microservices';

type MsName = 'SECURITY' | 'ORGANIZATION' | 'CATALOG' | 'INVENTORY' | 'AUDIT';

/**
 * Fábrica de clientes TCP hacia los microservicios.
 * A diferencia de crear un cliente por llamada, se cachea una instancia por microservicio.
 */
@Injectable()
export class ClientProxyService implements OnModuleDestroy {
    private readonly clients = new Map<MsName, ClientProxy>();

    constructor(private readonly config: ConfigService) {}

    private client(name: MsName): ClientProxy {
        if (!this.clients.has(name)) {
            this.clients.set(
                name,
                ClientProxyFactory.create({
                    transport: Transport.TCP,
                    options: {
                        host: this.config.get<string>(`MS_${name}_HOST`),
                        port: parseInt(this.config.get<string>(`MS_${name}_PORT`), 10),
                    },
                }),
            );
        }
        return this.clients.get(name);
    }

    clientProxySecurity(): ClientProxy {
        return this.client('SECURITY');
    }

    clientProxyOrganization(): ClientProxy {
        return this.client('ORGANIZATION');
    }

    clientProxyCatalog(): ClientProxy {
        return this.client('CATALOG');
    }

    clientProxyInventory(): ClientProxy {
        return this.client('INVENTORY');
    }

    clientProxyAudit(): ClientProxy {
        return this.client('AUDIT');
    }

    async onModuleDestroy() {
        await Promise.all([...this.clients.values()].map((c) => c.close()));
    }
}
